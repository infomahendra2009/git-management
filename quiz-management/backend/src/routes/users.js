import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { prisma } from '../db.js';
import { config } from '../config.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { normalizeEmail, normalizePhone, PHONE_RE, randomPassword, publicUser } from '../utils.js';
import { buildStudentTemplate, parseMustChangePassword, parseStudentUpload, rollNoFromRecord } from '../services/studentUpload.js';
import { deleteUsersAndRelatedData } from '../services/userDeletion.js';

const router = Router();
router.use(requireAuth);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
const uploadDir = path.resolve(config.uploadDir);

const phoneField = z.string().transform(normalizePhone).refine((v) => PHONE_RE.test(v), 'Invalid phone number');

const createSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().email().transform(normalizeEmail),
  phone: phoneField,
  role: z.enum(['ADMIN', 'TEACHER', 'STUDENT']),
  userCode: z.string().trim().min(1).max(40).optional(),
  classId: z.string().uuid().optional(),
  password: z.string().min(8).max(100).optional(),
  mustChangePassword: z.boolean().default(true),
}).superRefine((data, context) => {
  if (data.role === 'STUDENT' && !data.classId) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['classId'], message: 'Choose a class for student users' });
  }
  if (data.role !== 'STUDENT' && data.classId) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['classId'], message: 'Only student users can be assigned to a class here' });
  }
});

const updateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().email().transform(normalizeEmail).optional(),
  phone: phoneField.optional(),
  isActive: z.boolean().optional(),
});

const listQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  role: z.enum(['ADMIN', 'TEACHER', 'STUDENT']).optional(),
  classId: z.string().uuid().optional(),
  status: z.enum(['active', 'disabled', 'locked']).optional(),
});

async function nextUserCode(role, db = prisma) {
  const prefix = { ADMIN: 'ADM', TEACHER: 'TCH', STUDENT: 'STU' }[role];
  let n = (await db.user.count({ where: { role } })) + 1;
  for (;;) {
    const code = `${prefix}${String(n).padStart(4, '0')}`;
    if (!(await db.user.findUnique({ where: { userCode: code } }))) return code;
    n++;
  }
}

function handleDbError(e, res) {
  if (e.code === 'P2002') {
    const field = String(e.meta?.target || '');
    const label = field.includes('email') ? 'Email' : field.includes('phone') ? 'Phone' : 'User code';
    return res.status(409).json({ error: `${label} already in use` });
  }
  if (e.code === 'P2025') return res.status(404).json({ error: 'User not found' });
  throw e;
}

// List: admin sees everyone; teacher sees students only
router.get('/', requireRole('ADMIN', 'TEACHER'), async (req, res) => {
  const parsed = listQuerySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  const { role, q, classId, status } = parsed.data;
  if (req.user.role === 'TEACHER' && role && role !== 'STUDENT') {
    return res.status(403).json({ error: 'Teachers can only view students' });
  }
  const where = {};
  if (req.user.role === 'TEACHER') where.role = 'STUDENT';
  else if (role) where.role = role;
  if (q) {
    where.OR = [{ name: { contains: q } }, { email: { contains: q } }, { phone: { contains: q } }, { userCode: { contains: q } }];
  }
  if (classId) {
    const targetClass = await prisma.class.findFirst({
      where: { id: classId, ...(req.user.role === 'TEACHER' ? { ownerId: req.user.id } : {}) },
      select: { id: true },
    });
    if (!targetClass) return res.status(404).json({ error: 'Class not found' });
    where.memberships = { some: { classId } };
  }
  if (status === 'active') where.isActive = true;
  else if (status === 'disabled') where.isActive = false;
  else if (status === 'locked') where.lockedUntil = { gt: new Date() };
  const users = await prisma.user.findMany({ where, orderBy: { createdAt: 'desc' }, take: 500 });
  res.json({ users: users.map(publicUser) });
});

// Create: admin only (no self-registration)
router.post('/', requireRole('ADMIN'), async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  const d = parsed.data;
  const tempPassword = d.password || randomPassword();
  try {
    const passwordHash = await bcrypt.hash(tempPassword, 10);
    const user = await prisma.$transaction(async (tx) => {
      if (d.role === 'STUDENT') {
        const targetClass = await tx.class.findUnique({ where: { id: d.classId }, select: { id: true } });
        if (!targetClass) return null;
      }
      const created = await tx.user.create({
        data: {
          name: d.name,
          email: d.email,
          phone: d.phone,
          role: d.role,
          userCode: d.userCode || (await nextUserCode(d.role, tx)),
          passwordHash,
          mustChangePassword: d.mustChangePassword,
          createdById: req.user.id,
        },
      });
      if (d.role === 'STUDENT') {
        await tx.classMember.create({ data: { classId: d.classId, studentId: created.id } });
      }
      await tx.auditLog.create({
        data: {
          actorId: req.user.id,
          action: 'USER_CREATE',
          targetType: 'User',
          targetId: created.id,
          meta: { role: d.role, ...(d.classId ? { classId: d.classId } : {}) },
        },
      });
      return created;
    });
    if (!user) return res.status(404).json({ error: 'Class not found' });
    res.status(201).json({ user: publicUser(user), tempPassword });
  } catch (e) {
    handleDbError(e, res);
  }
});

router.get('/bulk-template', requireRole('ADMIN'), async (_req, res) => {
  const file = await buildStudentTemplate();
  res.set({
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': 'attachment; filename="students-template.xlsx"',
  });
  res.send(file);
});

router.post('/bulk-csv', requireRole('ADMIN'), upload.single('csv'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Choose a CSV or XLSX file to upload' });
  const classId = String(req.body.classId || '');
  if (!z.string().uuid().safeParse(classId).success) return res.status(400).json({ error: 'Choose a valid class' });
  const targetClass = await prisma.class.findUnique({ where: { id: classId }, select: { id: true } });
  if (!targetClass) return res.status(404).json({ error: 'Class not found' });

  let uploaded;
  try {
    uploaded = await parseStudentUpload(req.file.originalname, req.file.buffer);
  } catch (error) {
    return res.status(400).json({ error: `Could not read student upload: ${error.message}` });
  }
  const { headers, records } = uploaded;
  if (!records.length) return res.status(400).json({ error: 'The upload has no student rows' });
  if (records.length > 500) return res.status(400).json({ error: 'A single upload can contain at most 500 students' });
  const missingHeaders = ['name', 'email', 'phone'].filter((header) => !headers.includes(header));
  if (missingHeaders.length) return res.status(400).json({ error: `Missing required columns: ${missingHeaders.join(', ')}` });
  const hasChangePasswordColumn = headers.includes('mustchangepassword');
  const fallbackMustChangePassword = parseMustChangePassword(req.body.mustChangePassword);
  if (req.body.mustChangePassword !== undefined && fallbackMustChangePassword === undefined) {
    return res.status(400).json({ error: 'Choose Yes or No for the first-login password change setting' });
  }
  if (!hasChangePasswordColumn && fallbackMustChangePassword === undefined) {
    return res.status(428).json({
      error: 'This spreadsheet has no mustChangePassword column. Choose whether students must change their password at first login.',
      askMustChangePassword: true,
    });
  }

  const errors = [];
  const validRows = [];
  const seenEmails = new Set();
  const seenPhones = new Set();
  const seenCodes = new Set();
  records.forEach(({ data: record, rowNumber }) => {
    const suppliedRollNo = rollNoFromRecord(record);
    if (suppliedRollNo.error) {
      errors.push({ row: rowNumber, message: suppliedRollNo.error });
      return;
    }
    const mustChangePassword = hasChangePasswordColumn
      ? parseMustChangePassword(record.mustchangepassword)
      : fallbackMustChangePassword;
    if (mustChangePassword === undefined) {
      errors.push({ row: rowNumber, message: 'mustChangePassword must be Yes or No' });
      return;
    }
    const suppliedPassword = String(record.password ?? '');
    const parsed = createSchema.safeParse({
      name: record.name,
      email: record.email,
      phone: record.phone,
      role: 'STUDENT',
      mustChangePassword,
      ...(suppliedRollNo.rollNo ? { userCode: suppliedRollNo.rollNo } : {}),
      ...(suppliedPassword.trim() ? { password: suppliedPassword } : {}),
    });
    if (!parsed.success) {
      errors.push({ row: rowNumber, message: parsed.error.issues[0].message });
      return;
    }
    const student = parsed.data;
    if (seenEmails.has(student.email) || seenPhones.has(student.phone) || (student.userCode && seenCodes.has(student.userCode))) {
      errors.push({ row: rowNumber, message: 'Email, phone, and roll number must be unique within the upload' });
      return;
    }
    seenEmails.add(student.email);
    seenPhones.add(student.phone);
    if (student.userCode) seenCodes.add(student.userCode);
    const generatedPassword = student.password === undefined;
    validRows.push({
      ...student,
      passwordForHash: student.password || randomPassword(),
      generatedPassword,
      sourceRow: rowNumber,
    });
  });
  if (errors.length) return res.status(400).json({ error: 'Fix the invalid rows and upload the file again. No users were created.', errors });

  const existing = await prisma.user.findMany({
    where: { OR: [
      { email: { in: validRows.map((row) => row.email) } },
      { phone: { in: validRows.map((row) => row.phone) } },
      { userCode: { in: validRows.map((row) => row.userCode).filter(Boolean) } },
    ] },
    select: { email: true, phone: true, userCode: true },
  });
  const existingEmails = new Set(existing.map((user) => user.email));
  const existingPhones = new Set(existing.map((user) => user.phone));
  const existingCodes = new Set(existing.map((user) => user.userCode));
  const collisionErrors = validRows.flatMap((row) => {
    const collisions = [];
    if (existingEmails.has(row.email)) collisions.push('email already exists');
    if (existingPhones.has(row.phone)) collisions.push('phone already exists');
    if (row.userCode && existingCodes.has(row.userCode)) collisions.push('roll number already exists');
    return collisions.length ? [{ row: row.sourceRow, message: collisions.join(', ') }] : [];
  });
  if (collisionErrors.length) return res.status(409).json({ error: 'Some records already exist. No users were created.', errors: collisionErrors });

  let nextStudentCode = 1;
  const allocatedCodes = new Set(existingCodes);
  validRows.forEach((row) => {
    if (row.userCode) return;
    let code;
    do {
      code = `STU${String(nextStudentCode).padStart(4, '0')}`;
      nextStudentCode += 1;
    } while (allocatedCodes.has(code) || seenCodes.has(code));
    row.userCode = code;
    allocatedCodes.add(code);
  });

  try {
    const passwordHashes = await Promise.all(validRows.map((row) => bcrypt.hash(row.passwordForHash, 10)));
    validRows.forEach((row, index) => { row.passwordHash = passwordHashes[index]; });
    const createdUsers = await prisma.$transaction(async (tx) => {
      const users = [];
      for (const row of validRows) {
        const user = await tx.user.create({
          data: {
            name: row.name,
            email: row.email,
            phone: row.phone,
            role: 'STUDENT',
            userCode: row.userCode,
            passwordHash: row.passwordHash,
            mustChangePassword: row.mustChangePassword,
            createdById: req.user.id,
          },
        });
        await tx.classMember.create({ data: { classId, studentId: user.id } });
        await tx.auditLog.create({ data: { actorId: req.user.id, action: 'USER_CREATE', targetType: 'User', targetId: user.id, meta: { role: 'STUDENT', source: 'bulk_upload', classId } } });
        const result = publicUser(user);
        if (row.generatedPassword) result.tempPassword = row.passwordForHash;
        users.push(result);
      }
      return users;
    }, { timeout: 120_000 });
    res.status(201).json({ created: createdUsers.length, classId, users: createdUsers });
  } catch (error) {
    handleDbError(error, res);
  }
});

router.patch('/bulk-status', requireRole('ADMIN'), async (req, res) => {
  const parsed = z.object({
    userIds: z.array(z.string().uuid()).min(1).max(500),
    isActive: z.boolean(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  const userIds = [...new Set(parsed.data.userIds)];
  if (userIds.includes(req.user.id)) return res.status(400).json({ error: 'You cannot change your own account status' });
  const existing = await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true } });
  if (existing.length !== userIds.length) return res.status(404).json({ error: 'One or more selected users were not found' });
  await prisma.$transaction(async (tx) => {
    await tx.user.updateMany({ where: { id: { in: userIds } }, data: { isActive: parsed.data.isActive } });
    await tx.auditLog.createMany({
      data: userIds.map((targetId) => ({
        actorId: req.user.id,
        action: 'USER_UPDATE',
        targetType: 'User',
        targetId,
        meta: { isActive: parsed.data.isActive, bulk: true },
      })),
    });
  });
  res.json({ updated: userIds.length, isActive: parsed.data.isActive });
});

async function removeUsers(userIds, req, res) {
  if (userIds.includes(req.user.id)) {
    return res.status(400).json({ error: 'You cannot delete your own account' });
  }
  const existing = await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true } });
  if (existing.length !== userIds.length) return res.status(404).json({ error: 'One or more users were not found' });

  let result;
  try {
    result = await prisma.$transaction(
      (tx) => deleteUsersAndRelatedData(tx, userIds, req.user.id),
      { timeout: 120_000 }
    );
  } catch (error) {
    if (error.code === 'USER_NOT_FOUND') return res.status(404).json({ error: error.message });
    throw error;
  }

  const failedFiles = [];
  for (const filename of result.mediaFilesToRemove) {
    const filePath = path.resolve(uploadDir, filename);
    if (path.basename(filename) !== filename || path.dirname(filePath) !== uploadDir) {
      failedFiles.push(filename);
      continue;
    }
    try {
      await fs.promises.unlink(filePath);
    } catch (error) {
      if (error.code !== 'ENOENT') failedFiles.push(filename);
    }
  }
  if (failedFiles.length) {
    console.error(`Deleted user records, but could not remove ${failedFiles.length} media file(s).`);
    return res.status(500).json({
      error: `User data was deleted, but ${failedFiles.length} uploaded media file(s) could not be removed.`,
      deleted: result.deletedUsers,
      failedMediaFiles: failedFiles.length,
    });
  }

  const { mediaFilesToRemove, ...summary } = result;
  res.json({ ok: true, ...summary });
}

router.post('/bulk-delete', requireRole('ADMIN'), async (req, res) => {
  const parsed = z.object({ userIds: z.array(z.string().uuid()).min(1).max(500) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  const userIds = [...new Set(parsed.data.userIds)];
  return removeUsers(userIds, req, res);
});

router.delete('/:id', requireRole('ADMIN'), async (req, res) => {
  const parsed = z.string().uuid().safeParse(req.params.id);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid user ID' });
  return removeUsers([parsed.data], req, res);
});

router.patch('/:id', requireRole('ADMIN'), async (req, res) => {
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  if (req.params.id === req.user.id && parsed.data.isActive !== undefined) {
    return res.status(400).json({ error: 'You cannot change your own account status' });
  }
  try {
    const user = await prisma.user.update({ where: { id: req.params.id }, data: parsed.data });
    await prisma.auditLog.create({ data: { actorId: req.user.id, action: 'USER_UPDATE', targetType: 'User', targetId: user.id, meta: parsed.data } });
    res.json({ user: publicUser(user) });
  } catch (e) {
    handleDbError(e, res);
  }
});

router.post('/:id/reset-password', requireRole('ADMIN'), async (req, res) => {
  const tempPassword = randomPassword();
  try {
    await prisma.user.update({
      where: { id: req.params.id },
      data: { passwordHash: await bcrypt.hash(tempPassword, 10), mustChangePassword: true, failedLogins: 0, lockedUntil: null },
    });
    await prisma.auditLog.create({ data: { actorId: req.user.id, action: 'PASSWORD_RESET', targetType: 'User', targetId: req.params.id } });
    res.json({ tempPassword });
  } catch (e) {
    handleDbError(e, res);
  }
});

router.post('/:id/unlock', requireRole('ADMIN'), async (req, res) => {
  try {
    await prisma.user.update({ where: { id: req.params.id }, data: { failedLogins: 0, lockedUntil: null } });
    await prisma.auditLog.create({ data: { actorId: req.user.id, action: 'ACCOUNT_UNLOCKED', targetType: 'User', targetId: req.params.id } });
    res.json({ ok: true });
  } catch (e) {
    handleDbError(e, res);
  }
});

export default router;
