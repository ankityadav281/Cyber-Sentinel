import { useEffect, useState, lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { RealTimeProvider } from './context/RealTimeContext';
import ErrorBoundary from './components/ErrorBoundary';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import { ToastProvider, Skeleton } from './components/ui';
import { PERMISSIONS } from './utils/permissions';

import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Incidents = lazy(() => import('./pages/Incidents'));
const DeviceFleet = lazy(() => import('./pages/DeviceFleet'));
const MalwareAnalyzer = lazy(() => import('./pages/MalwareAnalyzer'));
const ResponseActions = lazy(() => import('./pages/ResponseActions'));
const Detections = lazy(() => import('./pages/Detections'));
const AuditLogs = lazy(() => import('./pages/AuditLogs'));
const SystemHealth = lazy(() => import('./pages/SystemHealth'));
const LogAnalyzer = lazy(() => import('./pages/LogAnalyzer'));
const VulnScanner = lazy(() => import('./pages/VulnScanner'));
const ThreatIntel = lazy(() => import('./pages/ThreatIntel'));
const Assistant = lazy(() => import('./pages/Assistant'));
const SecurityTools = lazy(() => import('./pages/SecurityTools'));
const ProtectionCenter = lazy(() => import('./pages/ProtectionCenter'));
const Sandbox = lazy(() => import('./pages/Sandbox'));
const Profile = lazy(() => import('./pages/Profile'));
const NotFound = lazy(() => import('./pages/NotFound'));

function PageSkeleton() {
  return (
    <div className="cs-page">
      <Skeleton height={28} width={260} style={{ marginBottom: 18 }} />
      <div className="cs-grid-kpi" style={{ marginBottom: 20 }}>
        <Skeleton height={96} />
        <Skeleton height={96} />
        <Skeleton height={96} />
        <Skeleton height={96} />
      </div>
      <Skeleton height={280} />
    </div>
  );
}

function AppShell() {
  const [theme, setTheme] = useState(() => localStorage.getItem('cs_theme') || 'dark');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('cs_theme', theme);
  }, [theme]);

  function toggleTheme() {
    setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
  }

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route
        path="/*"
        element={
          <ProtectedRoute>
            <Layout theme={theme} onToggleTheme={toggleTheme}>
              <Suspense fallback={<PageSkeleton />}>
                <Routes>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/incidents" element={<ProtectedRoute requiredPermissions={[PERMISSIONS.INCIDENTS_READ]}><Incidents /></ProtectedRoute>} />
                  <Route path="/devices" element={<ProtectedRoute requiredPermissions={[PERMISSIONS.DEVICES_READ]}><DeviceFleet /></ProtectedRoute>} />
                  <Route path="/malware" element={<ProtectedRoute requiredPermissions={[PERMISSIONS.MALWARE_READ]}><MalwareAnalyzer /></ProtectedRoute>} />
                  <Route path="/response-actions" element={<ProtectedRoute requiredPermissions={[PERMISSIONS.INCIDENTS_READ]}><ResponseActions /></ProtectedRoute>} />
                  <Route path="/detections" element={<ProtectedRoute requiredPermissions={[PERMISSIONS.DETECTIONS_READ]}><Detections /></ProtectedRoute>} />
                  <Route path="/audit-logs" element={<ProtectedRoute requiredPermissions={[PERMISSIONS.AUDIT_READ]}><AuditLogs /></ProtectedRoute>} />
                  <Route path="/settings" element={<ProtectedRoute requiredPermissions={[PERMISSIONS.SYSTEM_READ]}><SystemHealth /></ProtectedRoute>} />
                  <Route path="/log-analyzer" element={<ProtectedRoute requiredPermissions={[PERMISSIONS.TELEMETRY_READ]}><LogAnalyzer /></ProtectedRoute>} />
                  <Route path="/vuln-scanner" element={<ProtectedRoute requiredPermissions={[PERMISSIONS.DETECTIONS_READ]}><VulnScanner /></ProtectedRoute>} />
                  <Route path="/threat-intel" element={<ProtectedRoute requiredPermissions={[PERMISSIONS.THREATS_READ]}><ThreatIntel /></ProtectedRoute>} />
                  <Route path="/assistant" element={<ProtectedRoute requiredPermissions={[PERMISSIONS.AI_CHAT]}><Assistant /></ProtectedRoute>} />
                  <Route path="/protection-center" element={<ProtectedRoute requiredPermissions={[PERMISSIONS.THREATS_READ]}><ProtectionCenter /></ProtectedRoute>} />
                  <Route path="/sandbox" element={<ProtectedRoute requiredPermissions={[PERMISSIONS.DETECTIONS_READ]}><Sandbox /></ProtectedRoute>} />
                  <Route path="/security-tools" element={<SecurityTools />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </Layout>
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <RealTimeProvider>
            <AppShell />
          </RealTimeProvider>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
