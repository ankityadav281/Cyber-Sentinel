import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldIcon,
  SunIcon,
  MoonIcon,
  ActivityIcon,
  LockIcon,
  CheckCircleIcon,
} from './ui';

export function AuthShell({
  mode = 'login', // 'login' | 'register' | 'recovery'
  title,
  subtitle,
  headline = 'Unified Host Telemetry, SIEM Detection & Human-Approved SOAR',
  description = 'Monitor endpoints in real time, verify SHA-256 evidence chains, and govern containment actions with role-based clearance.',
  children,
}) {
  const [theme, setTheme] = useState(() => localStorage.getItem('cs_theme') || 'dark');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('cs_theme', theme);
  }, [theme]);

  const showSwitcher = mode === 'login' || mode === 'register';

  return (
    <div className="cs-auth-shell">
      <header className="cs-auth-topbar">
        <Link to="/login" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', color: 'var(--cs-text)' }}>
          <div style={{
            width: 34, height: 34, borderRadius: 9,
            background: 'var(--cs-primary-soft)', border: '1px solid var(--cs-border-strong)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: 'var(--cs-primary)',
          }}>
            <ShieldIcon size={18} />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 14, letterSpacing: '0.06em', fontFamily: 'var(--cs-font-display)' }}>
              CYBER SENTINEL
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--cs-text-muted)' }}>
              SOC / SIEM / EDR Platform
            </div>
          </div>
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="cs-badge cs-badge-success">Zero-Trust Auth</span>
          <button
            type="button"
            className="cs-btn cs-btn-secondary cs-btn-sm"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {theme === 'dark' ? <SunIcon size={14} /> : <MoonIcon size={14} />}
            <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>
        </div>
      </header>

      <main className="cs-auth-main">
        {/* Left Enterprise Context Column */}
        <section className="cs-auth-brief" aria-label="Platform capabilities">
          <div>
            <span className="cs-badge cs-badge-info" style={{ marginBottom: 12 }}>
              NIST SP 800-61 · RBAC · RFC 6238
            </span>
            <h1 style={{
              margin: '0 0 12px',
              fontSize: 32,
              lineHeight: 1.2,
              fontWeight: 800,
              fontFamily: 'var(--cs-font-display)',
              letterSpacing: '-0.02em',
            }}>
              {headline}
            </h1>
            <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.6, color: 'var(--cs-text-muted)' }}>
              {description}
            </p>
          </div>

          <div className="cs-auth-feature-list">
            <div className="cs-auth-feature-item">
              <div className="cs-auth-feature-icon"><ActivityIcon size={17} /></div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>HMAC-Signed Endpoint Telemetry</div>
                <div style={{ fontSize: 12.5, color: 'var(--cs-text-muted)', marginTop: 2 }}>
                  Replay-protected ingestion with MITRE ATT&amp;CK correlation and IOC enrichment.
                </div>
              </div>
            </div>
            <div className="cs-auth-feature-item">
              <div className="cs-auth-feature-icon"><LockIcon size={17} /></div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>Dual-Control Containment &amp; TOTP MFA</div>
                <div style={{ fontSize: 12.5, color: 'var(--cs-text-muted)', marginTop: 2 }}>
                  Strict role permissions, rotating refresh token families, and human approval gates.
                </div>
              </div>
            </div>
            <div className="cs-auth-feature-item">
              <div className="cs-auth-feature-icon"><CheckCircleIcon size={17} /></div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>Immutable Hash-Chained Forensics</div>
                <div style={{ fontSize: 12.5, color: 'var(--cs-text-muted)', marginTop: 2 }}>
                  Every incident timeline event and operator action is SHA-256 chained and verifiable.
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Right Form Card */}
        <section className="cs-auth-card" aria-label={title}>
          {showSwitcher && (
            <div className="cs-auth-switcher" role="tablist" aria-label="Authentication mode">
              <Link
                to="/login"
                role="tab"
                aria-selected={mode === 'login'}
                className={`cs-auth-switch-link ${mode === 'login' ? 'active' : ''}`}
              >
                Sign In
              </Link>
              <Link
                to="/register"
                role="tab"
                aria-selected={mode === 'register'}
                className={`cs-auth-switch-link ${mode === 'register' ? 'active' : ''}`}
              >
                Create Operator Profile
              </Link>
            </div>
          )}

          <div style={{ marginBottom: 20 }}>
            <h2 style={{ margin: '0 0 6px', fontSize: 21, fontWeight: 800, fontFamily: 'var(--cs-font-display)' }}>
              {title}
            </h2>
            {subtitle && (
              <p style={{ margin: 0, fontSize: 13, color: 'var(--cs-text-muted)', lineHeight: 1.5 }}>
                {subtitle}
              </p>
            )}
          </div>

          {children}
        </section>
      </main>
    </div>
  );
}
