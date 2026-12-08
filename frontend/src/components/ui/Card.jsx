export function Card({ title, subtitle, actions, children, className = '', style, bodyStyle, noPadding = false }) {
  return (
    <section className={`cs-card ${className}`.trim()} style={style}>
      {(title || subtitle || actions) && (
        <div className="cs-card-header">
          <div>
            {title && <h2 className="cs-card-title">{title}</h2>}
            {subtitle && <p className="cs-card-subtitle">{subtitle}</p>}
          </div>
          {actions && <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>{actions}</div>}
        </div>
      )}
      <div className={noPadding ? '' : 'cs-card-body'} style={bodyStyle}>
        {children}
      </div>
    </section>
  );
}
