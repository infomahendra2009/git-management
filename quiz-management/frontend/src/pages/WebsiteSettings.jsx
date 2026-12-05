import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function WebsiteSettings({ settings, onSaved }) {
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => setForm(settings), [settings]);

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setNotice('');
  };

  const uploadLogo = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setNotice('');
    setUploading(true);
    const body = new FormData();
    body.append('file', file);
    try {
      const result = await api('/media', { method: 'POST', body });
      setForm((current) => ({ ...current, logoUrl: result.url }));
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const save = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const saved = await api('/site-settings', { method: 'PUT', body: form });
      onSaved(saved);
      setNotice('Website settings saved.');
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="website-settings">
      <div className="card">
        <span className="eyebrow">ADMIN · WEBSITE</span>
        <h1>Website settings</h1>
        <p className="muted">Update the name, footer, logo, theme, and primary color shown across the website for all users.</p>
      </div>

      <form className="card" onSubmit={save}>
        <div className="website-settings-grid">
          <div>
            <label htmlFor="website-name">Website name</label>
            <input id="website-name" value={form.siteName} onChange={update('siteName')} maxLength={80} required />
          </div>
          <div>
            <label htmlFor="website-footer-text">Footer text</label>
            <input id="website-footer-text" value={form.footerText} onChange={update('footerText')} maxLength={120} placeholder="Learn at your own pace" />
            <p className="muted">Shown after the website name. Leave blank to show only the name.</p>
          </div>
          <div>
            <label htmlFor="website-theme">Website theme</label>
            <select id="website-theme" value={form.theme} onChange={update('theme')}>
              <option value="system">Use device setting</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </div>
          <div>
            <label htmlFor="website-primary-color">Primary color</label>
            <div className="website-primary-color">
              <input id="website-primary-color" type="color" value={form.primaryColor} onChange={update('primaryColor')} />
              <span>{form.primaryColor}</span>
            </div>
            <p className="muted">Used for buttons and highlights in both light and dark themes.</p>
          </div>
          <div>
            <label htmlFor="answer-history-access">Who can view submitted answers?</label>
            <select id="answer-history-access" value={form.answerHistoryAccess} onChange={update('answerHistoryAccess')}>
              <option value="staff">Teachers and admins (default)</option>
              <option value="admin">Admins only</option>
              <option value="all">Teachers, admins, and students on their own released attempts</option>
            </select>
          </div>
        </div>

        <div className="website-logo-field">
          <div>
            <label htmlFor="website-logo">Website logo</label>
            <input id="website-logo" type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={uploadLogo} disabled={uploading || saving} />
            <p className="muted">Upload a JPG, PNG, GIF or WebP image up to 5 MB.</p>
          </div>
          <div className="website-logo-preview" aria-label="Logo preview">
            {form.logoUrl
              ? <img src={form.logoUrl} alt="Website logo preview" />
              : <span>{form.siteName.trim().slice(0, 1).toUpperCase() || 'Q'}</span>}
          </div>
          {form.logoUrl && (
            <button type="button" className="secondary" onClick={() => { setForm((current) => ({ ...current, logoUrl: '' })); setNotice(''); }}>
              Remove logo
            </button>
          )}
        </div>

        <p className="muted">Changes apply across the website after you save.</p>
        {error && <div className="err" role="alert">{error}</div>}
        {notice && <div className="ok" role="status">{notice}</div>}
        <button type="submit" disabled={saving || uploading}>{saving ? 'Saving…' : 'Save website settings'}</button>
      </form>
    </section>
  );
}
