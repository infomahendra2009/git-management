import { useEffect, useState } from 'react';
import { api, getToken, setToken } from './api.js';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import ChangePassword from './pages/ChangePassword.jsx';
import PwaInstallButton from './pages/PwaInstallButton.jsx';
import { DEFAULT_SITE_SETTINGS, DEFAULT_THEME_COLORS } from './themeDefaults.js';

const CSS_COLOR_VARIABLES = {
  primary: '--brand',
  background: '--bg',
  surface: '--card',
  text: '--text',
  muted: '--muted',
  border: '--border',
  success: '--success',
  warning: '--warning',
  danger: '--danger',
  info: '--info',
};

function foregroundFor(hex) {
  const channels = hex.slice(1).match(/.{2}/g)?.map((value) => Number.parseInt(value, 16) / 255);
  if (!channels || channels.length !== 3) return '#fff';
  const [red, green, blue] = channels.map((value) => (
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  ));
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return luminance > 0.179 ? '#000' : '#fff';
}

export default function App() {
  const [user, setUser] = useState(null);
  const [config, setConfig] = useState({ otpEnabled: false, passwordResetEnabled: false });
  const [siteSettings, setSiteSettings] = useState(DEFAULT_SITE_SETTINGS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try { setConfig(await api('/auth/config')); } catch {}
      try { setSiteSettings(await api('/site-settings')); } catch (error) {
        console.error('Could not load website settings:', error.message);
      }
      if (getToken()) {
        try { setUser((await api('/auth/me')).user); } catch { setToken(null); }
      }
      setReady(true);
    })();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const systemTheme = window.matchMedia?.('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      const activeTheme = siteSettings.theme === 'system'
        ? (systemTheme?.matches ? 'dark' : 'light')
        : siteSettings.theme;
      if (siteSettings.theme === 'system') root.removeAttribute('data-theme');
      else root.dataset.theme = siteSettings.theme;
      const colors = siteSettings.themeColors?.[activeTheme] || DEFAULT_THEME_COLORS[activeTheme];
      Object.entries(CSS_COLOR_VARIABLES).forEach(([key, variable]) => root.style.setProperty(variable, colors[key]));
      root.style.setProperty('--brand-foreground', foregroundFor(colors.primary));
      root.style.setProperty('--portal-ink', colors.text);
      root.style.setProperty('--portal-lilac', `color-mix(in srgb, ${colors.primary} 11%, ${colors.surface})`);
      root.style.setProperty('--success-foreground', foregroundFor(colors.success));
      root.style.setProperty('--warning-foreground', foregroundFor(colors.warning));
      root.style.setProperty('--danger-foreground', foregroundFor(colors.danger));
      root.style.setProperty('--info-foreground', foregroundFor(colors.info));
      document.title = siteSettings.siteName || DEFAULT_SITE_SETTINGS.siteName;
    };
    applyTheme();
    if (siteSettings.theme !== 'system' || !systemTheme) return undefined;
    systemTheme.addEventListener?.('change', applyTheme);
    return () => systemTheme.removeEventListener?.('change', applyTheme);
  }, [siteSettings]);

  const onLogin = ({ token, user }) => { setToken(token); setUser(user); };
  const logout = () => { setToken(null); setUser(null); };

  let content;
  if (!ready) content = <div className="center muted">Loading…</div>;
  else if (!user) content = <Login config={config} onLogin={onLogin} siteSettings={siteSettings} />;
  else if (user.mustChangePassword) {
    content = <ChangePassword forced onDone={() => setUser({ ...user, mustChangePassword: false })} onLogout={logout} />;
  } else content = <Dashboard user={user} onLogout={logout} siteSettings={siteSettings} onSiteSettingsChange={setSiteSettings} />;

  return <>{content}<PwaInstallButton siteName={siteSettings.siteName} /></>;
}
