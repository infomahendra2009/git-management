import test from 'node:test';
import assert from 'node:assert/strict';
import { siteSettingsSchema } from '../src/services/siteSettings.js';

const existingSettings = {
  siteName: 'QuizPortal',
  logoUrl: '',
  theme: 'dark',
  answerHistoryAccess: 'staff',
};

test('older website settings receive footer and primary color defaults', () => {
  const parsed = siteSettingsSchema.safeParse(existingSettings);

  assert.equal(parsed.success, true);
  assert.equal(parsed.data.footerText, 'Learn at your own pace');
  assert.equal(parsed.data.primaryColor, '#635bdb');
});

test('website settings accept a custom primary color and empty footer text', () => {
  const parsed = siteSettingsSchema.safeParse({
    ...existingSettings,
    footerText: '  ',
    primaryColor: '#0A84FF',
  });

  assert.equal(parsed.success, true);
  assert.equal(parsed.data.footerText, '');
  assert.equal(parsed.data.primaryColor, '#0A84FF');
});

test('website settings reject invalid primary colors', () => {
  const parsed = siteSettingsSchema.safeParse({
    ...existingSettings,
    primaryColor: 'blue',
  });

  assert.equal(parsed.success, false);
});
