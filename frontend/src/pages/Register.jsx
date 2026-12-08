import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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
  UserIcon,
  MailIcon,
  LockIcon,
  EyeIcon,
  EyeOffIcon,
  ArrowRightIcon,
} from '../components/ui';

const COUNTRIES = [
  { code: 'IN', name: 'India', dial: '+91', flag: 'IN' },
  { code: 'US', name: 'United States', dial: '+1', flag: 'US' },
  { code: 'GB', name: 'United Kingdom', dial: '+44', flag: 'GB' },
  { code: 'AU', name: 'Australia', dial: '+61', flag: 'AU' },
  { code: 'CA', name: 'Canada', dial: '+1', flag: 'CA' },
  { code: 'DE', name: 'Germany', dial: '+49', flag: 'DE' },
  { code: 'FR', name: 'France', dial: '+33', flag: 'FR' },
  { code: 'JP', name: 'Japan', dial: '+81', flag: 'JP' },
  { code: 'SG', name: 'Singapore', dial: '+65', flag: 'SG' },
  { code: 'AE', name: 'UAE', dial: '+971', flag: 'AE' },
  { code: 'SA', name: 'Saudi Arabia', dial: '+966', flag: 'SA' },
  { code: 'BR', name: 'Brazil', dial: '+55', flag: 'BR' },
  { code: 'ZA', name: 'South Africa', dial: '+27', flag: 'ZA' },
];

function CountrySelector({ selected, onChange }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const dropRef = useRef(null);
  const searchRef = useRef(null);

  const filtered = COUNTRIES.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.dial.includes(search) ||
      c.code.toLowerCase().includes(search.toLowerCase())
  );

  useEffect(() => {
    function handleClick(e) {
      if (dropRef.current && !dropRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  useEffect(() => {
    if (open) setTimeout(() => searchRef.current?.focus(), 40);
    else setSearch('');
  }, [open]);

  return (
    <div ref={dropRef} style={{ position: 'relative', flexShrink: 0 }}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-label="Select country dialing code"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '0 12px',
          height: 44,
          background: 'var(--cs-bg-subtle)',
          border: '1px solid var(--cs-border)',
          borderRight: 'none',
          borderRadius: '6px 0 0 6px',
          cursor: 'pointer',
          color: 'var(--cs-text)',
          fontSize: 13,
          minWidth: 86,
        }}
      >
        <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--cs-text-muted)' }}>{selected.code}</span>
        <span style={{ color: 'var(--cs-primary)', fontWeight: 700, fontSize: 12.5 }}>{selected.dial}</span>
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            width: 230,
            maxHeight: 220,
            background: 'var(--cs-surface)',
            border: '1px solid var(--cs-border-strong)',
            borderRadius: 10,
            boxShadow: 'var(--cs-shadow-lg)',
            zIndex: 1000,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <input
            ref={searchRef}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search country or code..."
            className="cs-input"
            style={{ border: 'none', borderBottom: '1px solid var(--cs-border)', borderRadius: 0 }}
          />
          <div style={{ overflowY: 'auto', flex: 1 }}>
            {filtered.map((c) => (
              <button
                key={c.code}
                type="button"
                onClick={() => { onChange(c); setOpen(false); }}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 12.5,
                  textAlign: 'left',
                  color: 'var(--cs-text)',
                  background: c.code === selected.code ? 'var(--cs-primary-soft)' : 'transparent',
                }}
              >
                <span style={{ width: 22, fontSize: 11, fontWeight: 700, color: 'var(--cs-text-muted)' }}>{c.code}</span>
                <span style={{ flex: 1 }}>{c.name}</span>
                <span style={{ color: 'var(--cs-primary)', fontWeight: 600 }}>{c.dial}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [country, setCountry] = useState(COUNTRIES[0]);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const fullPhone = phoneNumber.trim() ? `${country.dial}${phoneNumber.trim()}` : '';
  const { passedCount, allValid } = evaluatePasscode(password);
  const strengthInfo = (() => {
    if (!password) return null;
    if (passedCount <= 2) return { label: 'Weak', color: 'var(--cs-danger)', pct: 32 };
    if (passedCount <= 4) return { label: 'Moderate', color: 'var(--cs-warning)', pct: 68 };
    return { label: 'Strong', color: 'var(--cs-success)', pct: 100 };
  })();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      return setError('Full name is required.');
    }
    if (!isGmailAddress(email)) {
      return setError(GMAIL_EMAIL_ERROR);
    }
    if (phoneNumber.trim() && !/^\d{4,15}$/.test(phoneNumber.trim())) {
      return setError('Enter a valid phone number (digits only, 4–15 digits).');
    }
    if (!allValid) {
      return setError('Passcode must satisfy all complexity requirements listed below.');
    }

    setLoading(true);
    try {
      await register(name.trim(), email.trim(), password, fullPhone);
      navigate('/');
    } catch (err) {
      const apiError = err.response?.data?.error;
      if (apiError) {
        setError(apiError);
      } else if (!err.response || err.code === 'ERR_NETWORK' || (err.response.status >= 500 && !err.response.data)) {
        setError('Unable to reach the authentication server. Verify the backend is running and retry.');
      } else {
        setError(err.message || 'Registration failed. Review details and retry.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      mode="register"
      title="Create Operator Profile"
      subtitle="Provision least-privilege SOC Analyst clearance credentials. Admins can adjust roles after enrollment."
      headline="Provision Least-Privilege Operator Clearance"
      description="New accounts start with SOC Analyst permissions and can immediately enroll in TOTP Multi-Factor Authentication."
    >
      {error && (
        <div className="cs-auth-error" role="alert">
          <AlertTriangleIcon size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="cs-auth-field">
          <label htmlFor="reg-name" className="cs-auth-field-label">Full Name</label>
          <div className="cs-auth-input-box">
            <UserIcon size={16} />
            <input
              id="reg-name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Alex Mercer"
              required
            />
          </div>
        </div>

        <div className="cs-auth-field">
          <label htmlFor="reg-email" className="cs-auth-field-label">
            Official Email <span style={{ color: 'var(--cs-text-muted)', fontWeight: 400 }}>(@gmail.com required)</span>
          </label>
          <div className="cs-auth-input-box">
            <MailIcon size={16} />
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex.mercer@gmail.com"
              pattern={GMAIL_EMAIL_PATTERN}
              title={GMAIL_EMAIL_TITLE}
              required
            />
          </div>
        </div>

        <div className="cs-auth-field">
          <label htmlFor="reg-phone" className="cs-auth-field-label">
            Mobile Number <span style={{ color: 'var(--cs-text-muted)', fontWeight: 400 }}>(optional for SMS recovery)</span>
          </label>
          <div style={{ display: 'flex' }}>
            <CountrySelector selected={country} onChange={setCountry} />
            <div className="cs-auth-input-box" style={{ flex: 1, borderRadius: '0 6px 6px 0' }}>
              <input
                id="reg-phone"
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ''))}
                placeholder="9876543210"
                maxLength={15}
              />
            </div>
          </div>
        </div>

        <div className="cs-auth-field">
          <label htmlFor="reg-password" className="cs-auth-field-label">Security Passcode</label>
          <div className="cs-auth-input-box">
            <LockIcon size={16} />
            <input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong passcode"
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
          {strengthInfo && (
            <div style={{ marginTop: 8 }}>
              <div style={{ height: 4, borderRadius: 4, background: 'var(--cs-bg-subtle)', overflow: 'hidden' }}>
                <div style={{ width: `${strengthInfo.pct}%`, height: '100%', background: strengthInfo.color, transition: 'width 0.2s ease' }} />
              </div>
              <div style={{ fontSize: 11, color: strengthInfo.color, marginTop: 4, fontWeight: 600 }}>
                Passcode strength: {strengthInfo.label}
              </div>
            </div>
          )}
          <PasscodeChecklist password={password} />
        </div>

        <Button type="submit" variant="primary" size="lg" loading={loading} style={{ width: '100%', marginTop: 6 }}>
          <span>Create Clearance Profile</span>
          <ArrowRightIcon size={16} />
        </Button>
      </form>
    </AuthShell>
  );
}
