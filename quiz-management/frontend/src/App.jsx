import { useEffect, useState } from 'react';
import { api, getToken, setToken } from './api.js';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import ChangePassword from './pages/ChangePassword.jsx';
import PwaInstallButton from './pages/PwaInstallButton.jsx';

const defaultSiteSettings = { siteName: 'QuizPortal', logoUrl: '', theme: 'system', answerHistoryAccess: 'staff' };

export default function App() {
  const [user, setUser] = useState(null);
  const [config, setConfig] = useState({ otpEnabled: false, passwordResetEnabled: false });
  const [siteSettings, setSiteSettings] = useState(defaultSiteSettings);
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
    if (siteSettings.theme === 'system') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.dataset.theme = siteSettings.theme;
    document.title = siteSettings.siteName || defaultSiteSettings.siteName;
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
