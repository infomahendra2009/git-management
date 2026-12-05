import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {
  buildStudentTemplate,
  parseMustChangePassword,
  parseStudentUpload,
  rollNoFromRecord,
} from '../src/services/studentUpload.js';

test('student Excel template preserves phone numbers and uses the rollNo column', async () => {
  const file = await buildStudentTemplate();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(file);
  const worksheet = workbook.worksheets[0];
  const parsed = await parseStudentUpload('students-template.xlsx', file);

  assert.equal(worksheet.getCell('C2').value, '+919876543210');
  assert.equal(worksheet.getCell('C2').numFmt, '@');
  assert.equal(worksheet.getCell('D2').numFmt, '@');
  assert.equal(worksheet.getCell('E2').numFmt, '@');
  assert.ok(parsed.headers.includes('rollno'));
  assert.ok(parsed.headers.includes('password'));
  assert.equal(parsed.records[0].data.phone, '+919876543210');
  assert.equal(parsed.records[0].data.rollno, 'STU0001');
  assert.equal(parsed.records[0].data.password, '');
});

test('student CSV import accepts both rollNo and legacy userCode headers', async () => {
  const current = await parseStudentUpload(
    'students.csv',
    Buffer.from('name,email,phone,rollNo\nAarav Sharma,aarav@example.com,+919876543210,STU0001\n'),
  );
  const legacy = await parseStudentUpload(
    'students.csv',
    Buffer.from('name,email,phone,userCode\nAarav Sharma,aarav@example.com,+919876543210,STU0002\n'),
  );

  assert.deepEqual(rollNoFromRecord(current.records[0].data), { rollNo: 'STU0001' });
  assert.deepEqual(rollNoFromRecord(legacy.records[0].data), { rollNo: 'STU0002' });
});

test('student import reports conflicting rollNo and userCode values', () => {
  assert.deepEqual(
    rollNoFromRecord({ rollno: 'STU0001', usercode: 'STU0002' }),
    { error: 'rollNo and userCode contain different values' },
  );
});

test('student import preserves passwords and parses first-login change choices', async () => {
  const parsed = await parseStudentUpload(
    'students.csv',
    Buffer.from('name,email,phone,password\nAarav Sharma,aarav@example.com,+919876543210,"  TempPass123  "\n'),
  );

  assert.equal(parsed.records[0].data.password, '  TempPass123  ');
  assert.equal(parseMustChangePassword('Yes'), true);
  assert.equal(parseMustChangePassword('false'), false);
  assert.equal(parseMustChangePassword(''), undefined);
});
