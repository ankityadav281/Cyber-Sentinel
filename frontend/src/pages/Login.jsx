import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AuthShell } from '../components/AuthShell';
import {
  GMAIL_EMAIL_PATTERN,
  GMAIL_EMAIL_TITLE,
  GMAIL_EMAIL_ERROR,
  isGmailAddress,
} from '../utils/emailValidation';
import {
  Button,
  AlertTriangleIcon,
  MailIcon,
  LockIcon,
  EyeIcon,
  EyeOffIcon,
  ArrowRightIcon,
  ArrowLeftIcon,
} from '../components/ui';

export default function Login() {
  const { login, verifyMFA } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);

  const [mfaChallenge, setMfaChallenge] = useState(null);
  const [totpCode, setTotpCode] = useState('');

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const t = setInterval(() => setLockoutSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [lockoutSeconds]);

  async function handleAuthenticate(e) {
    if (e) e.preventDefault();
    setError('');
    if (!isGmailAddress(email)) {
      return setError(GMAIL_EMAIL_ERROR);
    }
    setLoading(true);
    try {
      const res = await login(email.trim(), password);
      if (res && res.mfaRequired) {
        setMfaChallenge({
          mfaTicket: res.mfaTicket,
          email: res.email,
          mfaType: res.mfaType || 'totp',
        });
        setTotpCode('');
        return;
      }
      navigate('/');
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        (!err.response || err.code === 'ERR_NETWORK'
          ? 'Unable to reach authentication server. Verify the backend is running and retry.'
          : err.message || 'Authentication failed. Verify your credentials.');
      if (err.response?.status === 429) {
        const minMatch = msg.match(/(\d+)\s*minute/);
        setLockoutSeconds(minMatch ? parseInt(minMatch[1], 10) * 60 : 60);
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleMfaSubmit(e) {
    e.preventDefault();
    if (!totpCode || totpCode.trim().length !== 6) {
      setError('Enter the 6-digit verification code from your authenticator app.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await verifyMFA(mfaChallenge.mfaTicket, totpCode.trim());
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Invalid or expired authenticator code.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      mode="login"
      title={mfaChallenge ? 'Two-Factor Verification' : 'Sign in to SOC Console'}
      subtitle={
        mfaChallenge
          ? `Enter the 6-digit TOTP code for ${mfaChallenge.email}.`
          : 'Authenticate with your operator credentials to access telemetry, incidents, and SOAR controls.'
      }
    >
      {error && (
        <div className="cs-auth-error" role="alert">
          <AlertTriangleIcon size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{error}</span>
        </div>
      )}

      {lockoutSeconds > 0 && (
        <div
          style={{
            padding: '8px 12px',
            borderRadius: 6,
            background: 'var(--cs-warning-soft)',
            color: 'var(--cs-warning)',
            fontSize: 12.5,
            fontWeight: 600,
            marginBottom: 14,
          }}
        >
          Account lockout active — retry in {Math.floor(lockoutSeconds / 60)}:{String(lockoutSeconds % 60).padStart(2, '0')}
        </div>
      )}

      {mfaChallenge ? (
        <form onSubmit={handleMfaSubmit}>
          <div className="cs-auth-field">
            <label htmlFor="login-totp" className="cs-auth-field-label">
              Authenticator Code (6 digits)
            </label>
            <div className="cs-auth-input-box">
              <LockIcon size={16} />
              <input
                id="login-totp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                style={{
                  letterSpacing: '0.38em',
                  textAlign: 'center',
                  fontSize: 18,
                  fontWeight: 700,
                  fontFamily: 'var(--cs-font-mono)',
                }}
              />
            </div>
          </div>

          <Button type="submit" variant="primary" size="lg" loading={loading} style={{ width: '100%' }}>
            <span>Verify &amp; Enter Console</span>
            <ArrowRightIcon size={16} />
          </Button>

          <button
            type="button"
            className="cs-btn cs-btn-ghost cs-btn-sm"
            onClick={() => { setMfaChallenge(null); setError(''); }}
            style={{ width: '100%', marginTop: 10 }}
          >
            <ArrowLeftIcon size={14} />
            <span>Back to password sign-in</span>
          </button>
        </form>
      ) : (
        <form onSubmit={handleAuthenticate}>
          <div className="cs-auth-field">
            <label htmlFor="login-email" className="cs-auth-field-label">
              Operator Email
            </label>
            <div className="cs-auth-input-box">
              <MailIcon size={16} />
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="operator@gmail.com"
                pattern={GMAIL_EMAIL_PATTERN}
                title={GMAIL_EMAIL_TITLE}
                required
              />
            </div>
          </div>

          <div className="cs-auth-field">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label htmlFor="login-password" className="cs-auth-field-label">
                Passcode
              </label>
              <Link
                to="/forgot-password"
                style={{ fontSize: 12, color: 'var(--cs-primary)', fontWeight: 600, textDecoration: 'none' }}
              >
                Forgot passcode?
              </Link>
            </div>
            <div className="cs-auth-input-box">
              <LockIcon size={16} />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyUp={(e) => setCapsLockOn(e.getModifierState?.('CapsLock') || false)}
                placeholder="Enter your passcode"
                required
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide passcode' : 'Show passcode'}
                onClick={() => setShowPassword((s) => !s)}
                style={{ background: 'transparent', border: 'none', color: 'var(--cs-text-muted)', cursor: 'pointer', display: 'flex', padding: 4 }}
              >
                {showPassword ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
              </button>
            </div>

            {capsLockOn && (
              <div style={{ fontSize: 11.5, color: 'var(--cs-warning)', fontWeight: 600 }}>
                Caps Lock is turned on
              </div>
            )}

          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            disabled={lockoutSeconds > 0}
            style={{ width: '100%', marginTop: 4 }}
          >
            <span>Authenticate &amp; Enter Console</span>
            <ArrowRightIcon size={16} />
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
