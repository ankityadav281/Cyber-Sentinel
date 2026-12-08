import { CheckCircleIcon } from './ui';

export function evaluatePasscode(password = '') {
  const checks = [
    { id: 'len', label: '8+ characters', ok: password.length >= 8 },
    { id: 'upper', label: 'Uppercase (A-Z)', ok: /[A-Z]/.test(password) },
    { id: 'lower', label: 'Lowercase (a-z)', ok: /[a-z]/.test(password) },
    { id: 'digit', label: 'Number (0-9)', ok: /[0-9]/.test(password) },
    { id: 'special', label: 'Special symbol', ok: /[^A-Za-z0-9]/.test(password) },
  ];
  const passedCount = checks.filter((c) => c.ok).length;
  const allValid = passedCount === checks.length;
  return { checks, passedCount, allValid };
}

export function PasscodeChecklist({ password = '' }) {
  const { checks } = evaluatePasscode(password);

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
      gap: 6,
      marginTop: 8,
    }}>
      {checks.map((c) => (
        <div
          key={c.id}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            fontSize: 11.5,
            color: c.ok ? 'var(--cs-success)' : 'var(--cs-text-muted)',
            fontWeight: c.ok ? 600 : 400,
          }}
        >
          <CheckCircleIcon size={12} style={{ opacity: c.ok ? 1 : 0.35, flexShrink: 0 }} />
          <span>{c.label}</span>
        </div>
      ))}
    </div>
  );
}
