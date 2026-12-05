import { z } from 'zod';
import { prisma } from '../db.js';

const settingKey = 'website:branding';
export const defaultSiteSettings = {
  siteName: 'QuizPortal',
  logoUrl: '',
  theme: 'system',
  footerText: 'Learn at your own pace',
  primaryColor: '#635bdb',
  answerHistoryAccess: 'staff',
};

export const siteSettingsSchema = z.object({
  siteName: z.string().trim().min(1).max(80),
  logoUrl: z.string().max(500).refine((value) => !value || /^\/api\/media\/[0-9a-f-]{36}$/i.test(value), 'Upload a valid website logo'),
  theme: z.enum(['system', 'light', 'dark']),
  footerText: z.string().trim().max(120).default('Learn at your own pace'),
  primaryColor: z.string().regex(/^#[0-9a-f]{6}$/i, 'Choose a valid primary color').default('#635bdb'),
  answerHistoryAccess: z.enum(['staff', 'admin', 'all']).default('staff'),
});

export async function getWebsiteSettings() {
  const saved = await prisma.setting.findUnique({ where: { key: settingKey } });
  if (!saved) return defaultSiteSettings;
  const parsed = siteSettingsSchema.safeParse(saved.value);
  if (!parsed.success) throw new Error('Stored website settings are invalid');
  return parsed.data;
}

export { settingKey };
