export default function PortalBrand({ siteName, logoUrl }) {
  const name = siteName?.trim() || 'QuizPortal';
  return (
    <>
      <span className={`portal-brand-mark ${logoUrl ? 'has-logo' : ''}`} aria-hidden="true">
        {logoUrl ? <img src={logoUrl} alt="" /> : name.slice(0, 1).toUpperCase()}
      </span>
      <span>{name}</span>
    </>
  );
}
