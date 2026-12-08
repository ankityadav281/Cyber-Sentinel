import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AuthShell } from '../components/AuthShell';
import { PasscodeChecklist, evaluatePasscode } from '../components/PasscodeChecklist';
import {
  GMAIL_EMAIL_PATTERN,
  GMAIL_EMAIL_TITLE,
  GMAIL_EMAIL_ERROR,
  isGmailAddress,
} from '../utils/emailValidation';
import {
  Button,
  AlertTriangleIcon,
  CheckCircleIcon,
  MailIcon,
  LockIcon,
  KeyIcon,
  EyeIcon,
  EyeOffIcon,
  ArrowRightIcon,
  ArrowLeftIcon,
} from '../components/ui';

export default function ResetPassword() {
  const { resetPassword } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const queryToken = searchParams.get('token') || '';
  const queryMethod = searchParams.get('method') || (queryToken ? 'email' : 'phone');
  const queryEmail = searchParams.get('email') || '';
  const queryPhone = searchParams.get('phone') || '';

  const [method, setMethod] = useState(queryMethod);
  const [token, setToken] = useState(queryToken);
  const [email, setEmail] = useState(queryEmail);
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (queryToken) {
      setMethod('email');
      setToken(queryToken);
    }
  }, [queryToken]);

  const { allValid } = evaluatePasscode(newPassword);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (method === 'phone' && !isGmailAddress(email)) {
      return setError(GMAIL_EMAIL_ERROR);
    }
    if (newPassword !== confirmPassword) {
      return setError('Passcodes do not match. Verify and re-enter.');
    }
    if (!allValid) {
      return setError('New passcode must satisfy all complexity requirements.');
    }

    setLoading(true);
    try {
      const payload = method === 'email'
        ? { method: 'email', token: token.trim(), newPassword }
        : { method: 'phone', email: email.trim(), otp: otp.trim(), newPassword };
      await resetPassword(payload);
      setSuccess(true);
    } catch (err) {
      setError(err.response?.data?.error || 'Password reset failed. Check OTP or token and retry.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      mode="recovery"
      title={success ? 'Passcode Updated' : 'Reset Operator Passcode'}
      subtitle={
        success
          ? 'All existing sessions have been invalidated. Sign in with your new passcode.'
          : method === 'phone'
            ? `Verify your 6-digit SMS OTP${queryPhone ? ` (${queryPhone})` : ''} and choose a new passcode.`
            : 'Provide your recovery token and set a new complex passcode.'
      }
    >
      {error && (
        <div className="cs-auth-error" role="alert">
          <AlertTriangleIcon size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{error}</span>
        </div>
      )}

      {success ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="cs-auth-success" role="status">
            <CheckCircleIcon size={18} style={{ flexShrink: 0, marginTop: 1 }} />
            <div>
              <strong>Security clearance restored.</strong> Your passcode has been re-encrypted and active refresh tokens were revoked.
            </div>
          </div>
          <Button variant="primary" size="lg" onClick={() => navigate('/login')} style={{ width: '100%' }}>
            <span>Proceed to Sign In</span>
            <ArrowRightIcon size={16} />
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          {method === 'phone' ? (
            <>
              <div className="cs-auth-field">
                <label htmlFor="rp-email" className="cs-auth-field-label">Operator Email</label>
                <div className="cs-auth-input-box">
                  <MailIcon size={16} />
                  <input
                    id="rp-email"
                    type="email"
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
                <label htmlFor="rp-otp" className="cs-auth-field-label">6-Digit Mobile OTP</label>
                <div className="cs-auth-input-box">
                  <KeyIcon size={16} />
                  <input
                    id="rp-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    required
                    style={{ letterSpacing: '0.35em', textAlign: 'center', fontFamily: 'var(--cs-font-mono)', fontWeight: 700 }}
                  />
                </div>
              </div>
            </>
          ) : (
            !queryToken && (
              <div className="cs-auth-field">
                <label htmlFor="rp-token" className="cs-auth-field-label">Reset Token</label>
                <div className="cs-auth-input-box">
                  <KeyIcon size={16} />
                  <input
                    id="rp-token"
                    type="text"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="Paste token from recovery email"
                    required
                  />
                </div>
              </div>
            )
          )}

          <div className="cs-auth-field">
            <label htmlFor="rp-new" className="cs-auth-field-label">New Passcode</label>
            <div className="cs-auth-input-box">
              <LockIcon size={16} />
              <input
                id="rp-new"
                type={showPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                required
                minLength={8}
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
            <PasscodeChecklist password={newPassword} />
          </div>

          <div className="cs-auth-field">
            <label htmlFor="rp-confirm" className="cs-auth-field-label">Confirm New Passcode</label>
            <div className="cs-auth-input-box">
              <LockIcon size={16} />
              <input
                id="rp-confirm"
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter passcode"
                required
                minLength={8}
              />
            </div>
          </div>

          <Button type="submit" variant="primary" size="lg" loading={loading} style={{ width: '100%', marginTop: 4 }}>
            <span>Save &amp; Restore Access</span>
            <ArrowRightIcon size={16} />
          </Button>
        </form>
      )}

      {!success && (
        <div style={{ marginTop: 18, textAlign: 'center' }}>
          <Link
            to="/login"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--cs-primary)', fontWeight: 600, textDecoration: 'none' }}
          >
            <ArrowLeftIcon size={14} />
            <span>Back to Sign In</span>
          </Link>
        </div>
      )}
    </AuthShell>
  );
}
