import { useState, useRef, useEffect } from 'react';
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
  Tabs,
  AlertTriangleIcon,
  CheckCircleIcon,
  MailIcon,
  PhoneIcon,
  ArrowRightIcon,
  ArrowLeftIcon,
} from '../components/ui';

const COUNTRIES = [
  { code: 'IN', name: 'India', dial: '+91' },
  { code: 'US', name: 'United States', dial: '+1' },
  { code: 'GB', name: 'United Kingdom', dial: '+44' },
  { code: 'AU', name: 'Australia', dial: '+61' },
  { code: 'CA', name: 'Canada', dial: '+1' },
  { code: 'DE', name: 'Germany', dial: '+49' },
  { code: 'SG', name: 'Singapore', dial: '+65' },
  { code: 'AE', name: 'UAE', dial: '+971' },
];

export default function ForgotPassword() {
  const { forgotPassword } = useAuth();
  const navigate = useNavigate();

  const [method, setMethod] = useState('phone');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [country, setCountry] = useState(COUNTRIES[0]);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const dropRef = useRef(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function handleClick(e) {
      if (dropRef.current && !dropRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const fullPhone = phoneNumber.trim() ? `${country.dial}${phoneNumber.trim()}` : '';

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    if (method === 'email' && !isGmailAddress(email)) {
      return setError(GMAIL_EMAIL_ERROR);
    }
    setLoading(true);
    try {
      const payload = method === 'email'
        ? { method: 'email', email: email.trim() }
        : { method: 'phone', phone: fullPhone };
      const res = await forgotPassword(payload);
      if (method === 'email') {
        setStatusMsg(res.message || 'If an account exists, reset instructions have been sent.');
      } else {
        setStatusMsg(res.message || 'Single-use OTP dispatched.');
        setTimeout(() => {
          navigate(`/reset-password?method=phone&email=${encodeURIComponent(res.email || '')}&phone=${encodeURIComponent(fullPhone)}`);
        }, 1000);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to process recovery request. Verify details and retry.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      mode="recovery"
      title="Recover Operator Passcode"
      subtitle="Request a single-use recovery link via email or a 6-digit SMS OTP to rotate your passcode."
    >
      <div style={{ marginBottom: 18 }}>
        <Tabs
          activeTab={method}
          onChange={(id) => { setMethod(id); setError(''); setStatusMsg(''); }}
          tabs={[
            { id: 'phone', label: 'Mobile OTP', icon: <PhoneIcon size={13} /> },
            { id: 'email', label: 'Email Reset Link', icon: <MailIcon size={13} /> },
          ]}
        />
      </div>

      {error && (
        <div className="cs-auth-error" role="alert">
          <AlertTriangleIcon size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{error}</span>
        </div>
      )}

      {statusMsg && (
        <div className="cs-auth-success" role="status">
          <CheckCircleIcon size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{statusMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        {method === 'phone' ? (
          <div className="cs-auth-field">
            <label htmlFor="fp-phone" className="cs-auth-field-label">Registered Mobile Number</label>
            <div style={{ display: 'flex' }}>
              <div ref={dropRef} style={{ position: 'relative' }}>
                <button
                  type="button"
                  onClick={() => setOpen((o) => !o)}
                  style={{
                    height: 44, padding: '0 12px', display: 'flex', alignItems: 'center', gap: 6,
                    background: 'var(--cs-bg-subtle)', border: '1px solid var(--cs-border)', borderRight: 'none',
                    borderRadius: '6px 0 0 6px', color: 'var(--cs-text)', cursor: 'pointer', fontSize: 13,
                  }}
                >
                  <span style={{ fontSize: 11, color: 'var(--cs-text-muted)', fontWeight: 700 }}>{country.code}</span>
                  <span style={{ color: 'var(--cs-primary)', fontWeight: 700 }}>{country.dial}</span>
                </button>
                {open && (
                  <div style={{
                    position: 'absolute', top: 'calc(100% + 4px)', left: 0, width: 200, zIndex: 50,
                    background: 'var(--cs-surface)', border: '1px solid var(--cs-border-strong)', borderRadius: 8,
                    boxShadow: 'var(--cs-shadow-lg)', overflow: 'hidden',
                  }}>
                    {COUNTRIES.map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => { setCountry(c); setOpen(false); }}
                        style={{
                          width: '100%', padding: '8px 12px', border: 'none', textAlign: 'left',
                          background: c.code === country.code ? 'var(--cs-primary-soft)' : 'transparent',
                          color: 'var(--cs-text)', fontSize: 12.5, cursor: 'pointer', display: 'flex', justifyContent: 'space-between',
                        }}
                      >
                        <span>{c.name}</span>
                        <span style={{ color: 'var(--cs-primary)', fontWeight: 600 }}>{c.dial}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="cs-auth-input-box" style={{ flex: 1, borderRadius: '0 6px 6px 0' }}>
                <input
                  id="fp-phone"
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ''))}
                  placeholder="9876543210"
                  required
                  maxLength={15}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="cs-auth-field">
            <label htmlFor="fp-email" className="cs-auth-field-label">Operator Email</label>
            <div className="cs-auth-input-box">
              <MailIcon size={16} />
              <input
                id="fp-email"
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
        )}

        <Button type="submit" variant="primary" size="lg" loading={loading} style={{ width: '100%', marginTop: 4 }}>
          <span>{method === 'phone' ? 'Send Recovery OTP' : 'Send Reset Link'}</span>
          <ArrowRightIcon size={16} />
        </Button>
      </form>

      <div style={{ marginTop: 18, textAlign: 'center' }}>
        <Link
          to="/login"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--cs-primary)', fontWeight: 600, textDecoration: 'none' }}
        >
          <ArrowLeftIcon size={14} />
          <span>Back to Sign In</span>
        </Link>
      </div>
    </AuthShell>
  );
}
