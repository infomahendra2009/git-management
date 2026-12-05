import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { DEFAULT_THEME_COLORS, PRESET_THEME_PALETTES, THEME_COLOR_FIELDS } from '../themeDefaults.js';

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

  const updateThemeColor = (mode, field) => (event) => {
    const color = event.target.value;
    setForm((current) => ({
      ...current,
      themeColors: {
        ...current.themeColors,
        [mode]: { ...current.themeColors[mode], [field]: color },
      },
    }));
    setNotice('');
  };

  const applyThemePreset = (preset) => {
    setForm((current) => ({
      ...current,
      themeColors: {
        light: { ...preset.colors.light },
        dark: { ...preset.colors.dark },
      },
    }));
    setError('');
    setNotice(`${preset.name} selected for Light and Dark themes. Save to apply it.`);
  };

  const isPresetSelected = (preset) => ['light', 'dark'].every((mode) => (
    THEME_COLOR_FIELDS.every(([field]) => form.themeColors[mode][field] === preset.colors[mode][field])
  ));

  const resetTheme = () => {
    setForm((current) => ({ ...current, theme: 'system', themeColors: DEFAULT_THEME_COLORS }));
    setError('');
    setNotice('Default theme selected. Save to apply it; your website name, logo, and footer are unchanged.');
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
        <p className="muted">Customize the website name, footer, theme, and full color palettes for Light and Dark themes.</p>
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
            <label htmlFor="answer-history-access">Who can view submitted answers?</label>
            <select id="answer-history-access" value={form.answerHistoryAccess} onChange={update('answerHistoryAccess')}>
              <option value="staff">Teachers and admins (default)</option>
              <option value="admin">Admins only</option>
              <option value="all">Teachers, admins, and students on their own released attempts</option>
            </select>
          </div>
        </div>

        <section className="theme-presets" aria-labelledby="theme-presets-title">
          <div className="theme-presets-heading">
            <div>
              <h2 id="theme-presets-title">Quick color themes</h2>
              <p className="muted">Choose a coordinated Light and Dark palette, then customize any color below.</p>
            </div>
          </div>
          <div className="theme-preset-grid">
            {PRESET_THEME_PALETTES.map((preset) => {
              const selected = isPresetSelected(preset);
              return (
                <button
                  type="button"
                  key={preset.id}
                  className={`theme-preset-card ${selected ? 'selected' : ''}`}
                  aria-pressed={selected}
                  title={`Apply ${preset.name} to Light and Dark themes`}
                  onClick={() => applyThemePreset(preset)}
                  disabled={saving || uploading}
                >
                  <span className="theme-preset-title">
                    <strong>{preset.name}</strong>
                    {selected && <span className="theme-preset-selected">Selected</span>}
                  </span>
                  <span className="theme-preset-description">{preset.description}</span>
                  <span className="theme-preset-preview" aria-hidden="true">
                    {['light', 'dark'].map((mode) => (
                      <span className="theme-preset-swatch-row" key={mode}>
                        <span className="theme-preset-mode">{mode === 'light' ? 'Light' : 'Dark'}</span>
                        {['primary', 'background', 'success', 'warning', 'danger'].map((field) => (
                          <span
                            className="theme-preset-swatch"
                            key={field}
                            style={{ backgroundColor: preset.colors[mode][field] }}
                          />
                        ))}
                      </span>
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <div className="theme-color-settings">
          {['light', 'dark'].map((mode) => (
            <fieldset className="theme-color-palette" key={mode}>
              <legend>{mode === 'light' ? 'Light theme colors' : 'Dark theme colors'}</legend>
              <div className="theme-color-grid">
                {THEME_COLOR_FIELDS.map(([field, label]) => {
                  const id = `theme-${mode}-${field}`;
                  return (
                    <label className="theme-color-control" htmlFor={id} key={field}>
                      <span>{label}</span>
                      <span className="theme-color-input">
                        <input
                          id={id}
                          type="color"
                          value={form.themeColors[mode][field]}
                          onChange={updateThemeColor(mode, field)}
                          disabled={saving}
                        />
                        <code>{form.themeColors[mode][field]}</code>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>
        <div className="theme-reset-row">
          <button type="button" className="secondary" onClick={resetTheme} disabled={saving || uploading}>Reset theme to defaults</button>
          <p className="muted">Resets only the theme mode and colors. Save to apply; site name, logo, footer, and answer access are kept.</p>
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
