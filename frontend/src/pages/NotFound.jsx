import { Link } from 'react-router-dom';
import { AlertTriangleIcon } from '../components/ui';

export default function NotFound() {
  return (
    <div className="cs-page" style={{ display: 'flex', justifyContent: 'center', paddingTop: 72 }}>
      <div className="cs-card" style={{ maxWidth: 460, width: '100%', padding: 36, textAlign: 'center' }}>
        <div style={{
          width: 56, height: 56, borderRadius: 14, margin: '0 auto 16px',
          background: 'var(--cs-warning-soft)', color: 'var(--cs-warning)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <AlertTriangleIcon size={26} />
        </div>
        <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--cs-primary)', letterSpacing: '0.08em' }}>
          ERROR 404
        </div>
        <h1 style={{ margin: '6px 0 8px', fontSize: 22, fontWeight: 700 }}>Route Not Found</h1>
        <p style={{ margin: '0 0 22px', fontSize: 13.5, color: 'var(--cs-text-muted)', lineHeight: 1.5 }}>
          The requested SOC module or path does not exist on this console.
        </p>
        <Link to="/" className="cs-btn cs-btn-primary" style={{ textDecoration: 'none' }}>
          Return to Operations Dashboard
        </Link>
      </div>
    </div>
  );
}
