export const DEFAULT_THEME_COLORS = {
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

export const DEFAULT_SITE_SETTINGS = {
  siteName: 'QuizPortal',
  logoUrl: '',
  theme: 'system',
  footerText: 'Learn at your own pace',
  themeColors: DEFAULT_THEME_COLORS,
  answerHistoryAccess: 'staff',
};

export const THEME_COLOR_FIELDS = [
  ['primary', 'Primary'],
  ['background', 'Background'],
  ['surface', 'Card / surface'],
  ['text', 'Text'],
  ['muted', 'Muted text'],
  ['border', 'Borders'],
  ['success', 'Success'],
  ['warning', 'Warning'],
  ['danger', 'Error / danger'],
  ['info', 'Information'],
];
