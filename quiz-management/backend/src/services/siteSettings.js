import { z } from 'zod';
import { prisma } from '../db.js';

const settingKey = 'website:branding';
export const defaultThemeColors = {
  light: {
    primary: '#635bdb',
    background: '#f4f6fb',
    surface: '#ffffff',
    text: '#19213a',
    muted: '#75809a',
    border: '#e5e9f2',
    success: '#218461',
    warning: '#a66a15',
    danger: '#d64b5b',
    info: '#357ac9',
  },
  dark: {
    primary: '#938bff',
    background: '#111522',
    surface: '#1a2030',
    text: '#edf0fa',
    muted: '#9ba6bf',
    border: '#30384c',
    success: '#62c8a4',
    warning: '#f0b858',
    danger: '#ff6b6b',
    info: '#74b9ff',
  },
};

export const defaultSiteSettings = {
  siteName: 'QuizPortal',
  logoUrl: '',
  theme: 'system',
  footerText: 'Learn at your own pace',
  themeColors: defaultThemeColors,
  answerHistoryAccess: 'staff',
};

const hexColor = z.string().regex(/^#[0-9a-f]{6}$/i, 'Choose a valid color');
const themePaletteSchema = (defaults) => z.object({
  primary: hexColor.default(defaults.primary),
  background: hexColor.default(defaults.background),
  surface: hexColor.default(defaults.surface),
  text: hexColor.default(defaults.text),
  muted: hexColor.default(defaults.muted),
  border: hexColor.default(defaults.border),
  success: hexColor.default(defaults.success),
  warning: hexColor.default(defaults.warning),
  danger: hexColor.default(defaults.danger),
  info: hexColor.default(defaults.info),
});

const themeColorsSchema = z.object({
  light: themePaletteSchema(defaultThemeColors.light).default(defaultThemeColors.light),
  dark: themePaletteSchema(defaultThemeColors.dark).default(defaultThemeColors.dark),
});

const storedSiteSettingsSchema = z.object({
  siteName: z.string().trim().min(1).max(80),
  logoUrl: z.string().max(500).refine((value) => !value || /^\/api\/media\/[0-9a-f-]{36}$/i.test(value), 'Upload a valid website logo'),
  theme: z.enum(['system', 'light', 'dark']),
  footerText: z.string().trim().max(120).default('Learn at your own pace'),
  themeColors: themeColorsSchema.optional(),
  primaryColor: hexColor.optional(),
  answerHistoryAccess: z.enum(['staff', 'admin', 'all']).default('staff'),
});

export const siteSettingsSchema = storedSiteSettingsSchema.transform((settings) => {
  const legacyPrimary = settings.primaryColor;
  const themeColors = settings.themeColors || {
    light: { ...defaultThemeColors.light, ...(legacyPrimary ? { primary: legacyPrimary } : {}) },
    dark: { ...defaultThemeColors.dark, ...(legacyPrimary ? { primary: legacyPrimary } : {}) },
  };
  return {
    siteName: settings.siteName,
    logoUrl: settings.logoUrl,
    theme: settings.theme,
    footerText: settings.footerText,
    themeColors,
    answerHistoryAccess: settings.answerHistoryAccess,
  };
});

export async function getWebsiteSettings() {
  const saved = await prisma.setting.findUnique({ where: { key: settingKey } });
  if (!saved) return defaultSiteSettings;
  const parsed = siteSettingsSchema.safeParse(saved.value);
  if (!parsed.success) throw new Error('Stored website settings are invalid');
  return parsed.data;
}

export { settingKey };
