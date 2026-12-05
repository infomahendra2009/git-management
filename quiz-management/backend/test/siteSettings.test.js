import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultThemeColors, siteSettingsSchema } from '../src/services/siteSettings.js';

const existingSettings = {
  siteName: 'QuizPortal',
  logoUrl: '',
  theme: 'dark',
  answerHistoryAccess: 'staff',
};

test('older website settings receive the default footer and color palettes', () => {
  const parsed = siteSettingsSchema.safeParse(existingSettings);

  assert.equal(parsed.success, true);
  assert.equal(parsed.data.footerText, 'Learn at your own pace');
  assert.deepEqual(parsed.data.themeColors, defaultThemeColors);
});

test('legacy custom primary colors are carried into both theme palettes', () => {
  const parsed = siteSettingsSchema.safeParse({
    ...existingSettings,
    primaryColor: '#0A84FF',
  });

  assert.equal(parsed.success, true);
  assert.equal(parsed.data.themeColors.light.primary, '#0A84FF');
  assert.equal(parsed.data.themeColors.dark.primary, '#0A84FF');
});

test('website settings accept custom palettes and empty footer text', () => {
  const parsed = siteSettingsSchema.safeParse({
    ...existingSettings,
    footerText: '  ',
    themeColors: {
      light: { ...defaultThemeColors.light, primary: '#0A84FF' },
      dark: { ...defaultThemeColors.dark, background: '#070B13' },
    },
  });

  assert.equal(parsed.success, true);
  assert.equal(parsed.data.footerText, '');
  assert.equal(parsed.data.themeColors.light.primary, '#0A84FF');
  assert.equal(parsed.data.themeColors.dark.background, '#070B13');
});

test('website settings reject invalid theme colors', () => {
  const parsed = siteSettingsSchema.safeParse({
    ...existingSettings,
    themeColors: {
      light: { ...defaultThemeColors.light, primary: 'blue' },
      dark: defaultThemeColors.dark,
    },
  });

  assert.equal(parsed.success, false);
});
