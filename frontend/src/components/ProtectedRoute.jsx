import { Navigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { hasAnyPermission } from '../utils/permissions';
import { ShieldIcon } from './ui';

export default function ProtectedRoute({ children, requiredPermissions = [] }) {
  const { user, token } = useAuth();
  const location = useLocation();

  if (!token || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requiredPermissions.length > 0 && !hasAnyPermission(user.role, requiredPermissions)) {
    return (
      <div className="cs-page" style={{ display: 'flex', justifyContent: 'center', paddingTop: 64 }}>
        <div className="cs-card" style={{ maxWidth: 460, width: '100%', padding: 32, textAlign: 'center' }}>
          <div style={{
            width: 52, height: 52, borderRadius: 12, margin: '0 auto 14px',
            background: 'var(--cs-danger-soft)', color: 'var(--cs-danger)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <ShieldIcon size={24} />
          </div>
          <h1 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 700 }}>Access Restricted</h1>
          <p style={{ margin: '0 0 20px', fontSize: 13, color: 'var(--cs-text-muted)', lineHeight: 1.5 }}>
            Your current clearance role (<strong>{user.role}</strong>) does not have permission to view this module.
          </p>
          <Link to="/" className="cs-btn cs-btn-primary" style={{ textDecoration: 'none' }}>
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return children;
}
