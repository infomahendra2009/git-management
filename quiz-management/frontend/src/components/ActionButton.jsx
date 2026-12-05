const ICONS = {
  add: <path d="M12 5v14m-7-7h14" />,
  edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /></>,
  delete: <><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="m19 6-1 14H6L5 6" /><path d="M10 11v5m4-5v5" /></>,
  copy: <><rect x="8" y="8" width="13" height="13" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></>,
  password: <><circle cx="8" cy="15" r="4" /><path d="m11 12 9-9m-3 3 3 3m-6 0 3 3" /></>,
  unlock: <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 7.7-1.5" /></>,
  activate: <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /></>,
  deactivate: <><circle cx="12" cy="12" r="9" /><path d="M8 12h8" /></>,
};

export default function ActionButton({ icon, children, className = '', type = 'button', tooltip, ariaLabel, ...props }) {
  const iconOnly = !children;
  return (
    <button
      type={type}
      className={`action-button ${iconOnly ? 'action-icon-button' : ''} ${className}`}
      title={tooltip || undefined}
      aria-label={ariaLabel || (iconOnly ? tooltip : undefined)}
      {...props}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {ICONS[icon]}
      </svg>
      {children && <span>{children}</span>}
    </button>
  );
}
