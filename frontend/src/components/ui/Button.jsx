export function Button({
  children,
  variant = 'secondary',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  style,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`cs-btn cs-btn-${variant} cs-btn-${size} ${className}`.trim()}
      style={style}
      {...props}
    >
      {loading && (
        <span
          aria-hidden="true"
          style={{
            width: 13,
            height: 13,
            borderRadius: '50%',
            border: '2px solid currentColor',
            borderTopColor: 'transparent',
            display: 'inline-block',
            animation: 'spin 0.7s linear infinite',
          }}
        />
      )}
      {children}
    </button>
  );
}
