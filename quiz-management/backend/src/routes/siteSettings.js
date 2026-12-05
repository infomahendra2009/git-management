import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../services/audit.js';
import { getWebsiteSettings, settingKey, siteSettingsSchema } from '../services/siteSettings.js';

const router = Router();

router.get('/', async (_req, res) => {
  res.json(await getWebsiteSettings());
});

router.put('/', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const parsed = siteSettingsSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });

  await prisma.setting.upsert({
    where: { key: settingKey },
    create: { key: settingKey, value: parsed.data },
    update: { value: parsed.data },
  });
  await audit(req.user.id, 'WEBSITE_SETTINGS_UPDATED', {
    targetType: 'Setting',
    targetId: settingKey,
    meta: {
      siteName: parsed.data.siteName,
      theme: parsed.data.theme,
      primaryColor: parsed.data.primaryColor,
      answerHistoryAccess: parsed.data.answerHistoryAccess,
    },
    ip: req.ip,
  });
  res.json(parsed.data);
});

export default router;
