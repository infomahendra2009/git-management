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

export const PRESET_THEME_PALETTES = [
  { id: 'indigo', name: 'Indigo Classic', description: 'Balanced violet and cool neutrals', colors: DEFAULT_THEME_COLORS },
  {
    id: 'ocean',
    name: 'Ocean Blue',
    description: 'Clear blue with cool backgrounds',
    colors: {
      light: { primary: '#1769aa', background: '#f3f8fc', surface: '#ffffff', text: '#182b3d', muted: '#63788c', border: '#d8e5ef', success: '#14805e', warning: '#a86711', danger: '#c8424e', info: '#2274b8' },
      dark: { primary: '#6db8f5', background: '#101a24', surface: '#182633', text: '#eaf3fa', muted: '#9bb1c2', border: '#2d4353', success: '#5bc49a', warning: '#f0bd67', danger: '#ff7882', info: '#83c9ff' },
    },
  },
  {
    id: 'forest',
    name: 'Forest Green',
    description: 'Calm green with natural neutrals',
    colors: {
      light: { primary: '#24734c', background: '#f4f8f4', surface: '#ffffff', text: '#1d3025', muted: '#6b7f71', border: '#dce8dd', success: '#18794e', warning: '#a36714', danger: '#c9454f', info: '#3479ac' },
      dark: { primary: '#70c99a', background: '#111b16', surface: '#1b2921', text: '#edf5ee', muted: '#9db1a3', border: '#33463a', success: '#70c99a', warning: '#f0bf6a', danger: '#ff7d84', info: '#83b9e3' },
    },
  },
  {
    id: 'teal',
    name: 'Teal Breeze',
    description: 'Fresh teal with soft blue-gray surfaces',
    colors: {
      light: { primary: '#087e8b', background: '#f1f8f8', surface: '#ffffff', text: '#173033', muted: '#668084', border: '#d7e7e8', success: '#1b8062', warning: '#a76712', danger: '#c84350', info: '#317db5' },
      dark: { primary: '#58c8cf', background: '#101c1f', surface: '#192a2d', text: '#eaf5f5', muted: '#9bb7b8', border: '#30474a', success: '#62c9a0', warning: '#f1bc66', danger: '#ff7c84', info: '#80c6ee' },
    },
  },
  {
    id: 'rose',
    name: 'Rose Garden',
    description: 'Warm rose with gentle neutral tones',
    colors: {
      light: { primary: '#ad3f68', background: '#fbf5f7', surface: '#ffffff', text: '#35212a', muted: '#856d78', border: '#eddee4', success: '#247b5d', warning: '#a76717', danger: '#c43e51', info: '#4778aa' },
      dark: { primary: '#f08bab', background: '#20151b', surface: '#2d1f27', text: '#f8edf1', muted: '#c0a6b1', border: '#49313d', success: '#69c6a1', warning: '#edbd70', danger: '#ff8290', info: '#91bde5' },
    },
  },
  {
    id: 'sunset',
    name: 'Sunset Amber',
    description: 'Warm amber with deep ink contrast',
    colors: {
      light: { primary: '#a85e20', background: '#fbf7f1', surface: '#ffffff', text: '#35291f', muted: '#837568', border: '#ece1d4', success: '#287958', warning: '#a45d14', danger: '#c5444b', info: '#3977a5' },
      dark: { primary: '#e7a66a', background: '#1d1814', surface: '#2a211a', text: '#f6eee5', muted: '#b8a797', border: '#44372b', success: '#69c49a', warning: '#efbd72', danger: '#ff7d82', info: '#8bbbe0' },
    },
  },
  {
    id: 'graphite',
    name: 'Graphite',
    description: 'Minimal charcoal with crisp blue accents',
    colors: {
      light: { primary: '#3e5a80', background: '#f4f6f8', surface: '#ffffff', text: '#202a35', muted: '#6e7a87', border: '#dce2e8', success: '#26785b', warning: '#a16b20', danger: '#c44750', info: '#3e72a6' },
      dark: { primary: '#91b5e3', background: '#14181d', surface: '#20262d', text: '#edf1f5', muted: '#a2adb9', border: '#38414b', success: '#6fc39f', warning: '#e8bd78', danger: '#fa8288', info: '#91bde7' },
    },
  },
];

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
