import { NavLink, useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useRealTime } from '../context/RealTimeContext';
import { useState, useEffect, useRef, useMemo } from 'react';
import client from '../api/client';
import AIBubble from './AIBubble';
import { PERMISSIONS, hasAnyPermission } from '../utils/permissions';
import {
  useToast,
  ShieldIcon,
  LayoutGridIcon,
  AlertOctagonIcon,
  BotIcon,
  ServerIcon,
  FileWarningIcon,
  ActivityIcon,
  RadarIcon,
  ListIcon,
  AlertTriangleIcon,
  TerminalIcon,
  KeyIcon,
  SlidersIcon,
  UserIcon,
  SearchIcon,
  MenuIcon,
  SunIcon,
  MoonIcon,
  Volume2Icon,
  VolumeXIcon,
  ChevronRightIcon,
  XIcon,
} from './ui';

const NAV_GROUPS = [
  {
    title: 'OPERATIONS & SOC',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutGridIcon, permissions: [] },
      { to: '/incidents', label: 'Incidents & Forensics', badge: 'SOC', badgeColor: '#f43f5e', icon: AlertOctagonIcon, permissions: [PERMISSIONS.INCIDENTS_READ] },
      { to: '/response-actions', label: 'Response Queue', badge: 'SOAR', badgeColor: '#f59e0b', icon: ShieldIcon, permissions: [PERMISSIONS.INCIDENTS_READ] },
      { to: '/assistant', label: 'AI Copilot', badge: 'AI', badgeColor: '#a855f7', icon: BotIcon, permissions: [PERMISSIONS.AI_CHAT] },
    ],
  },
  {
    title: 'EDR & DETECTION',
    items: [
      { to: '/devices', label: 'Device Fleet', icon: ServerIcon, permissions: [PERMISSIONS.DEVICES_READ] },
      { to: '/malware', label: 'Malware Analyzer', icon: FileWarningIcon, permissions: [PERMISSIONS.MALWARE_READ] },
      { to: '/detections', label: 'Detections & Rules', icon: ActivityIcon, permissions: [PERMISSIONS.DETECTIONS_READ] },
      { to: '/threat-intel', label: 'Threat Radar & IOCs', icon: RadarIcon, permissions: [PERMISSIONS.THREATS_READ] },
    ],
  },
  {
    title: 'SECURITY TOOLS',
    items: [
      { to: '/log-analyzer', label: 'SIEM Log Analyzer', icon: ListIcon, permissions: [PERMISSIONS.TELEMETRY_READ] },
      { to: '/vuln-scanner', label: 'Vulnerability Scanner', icon: AlertTriangleIcon, permissions: [PERMISSIONS.DETECTIONS_READ] },
      { to: '/protection-center', label: 'Protection Center', icon: ShieldIcon, permissions: [PERMISSIONS.THREATS_READ] },
      { to: '/sandbox', label: 'Attack & WAF Lab', icon: TerminalIcon, permissions: [PERMISSIONS.DETECTIONS_READ] },
      { to: '/security-tools', label: 'Security & Crypto Suite', icon: KeyIcon, permissions: [] },
    ],
  },
  {
    title: 'GOVERNANCE & SYSTEM',
    items: [
      { to: '/audit-logs', label: 'Audit Logs', icon: ListIcon, permissions: [PERMISSIONS.AUDIT_READ] },
      { to: '/profile', label: 'Operator Clearance', icon: UserIcon, permissions: [] },
      { to: '/settings', label: 'System Health', icon: SlidersIcon, permissions: [PERMISSIONS.SYSTEM_READ] },
    ],
  },
];

export default function Layout({ children, theme, onToggleTheme }) {
  const { user, logout } = useAuth();
  const { connected, connectionState, latencyMs, systemMetrics, liveAttacks } = useRealTime();
  const { toast, soundEnabled, toggleSound } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 900 : false));
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showCmdPalette, setShowCmdPalette] = useState(false);
  const [cmdSearch, setCmdSearch] = useState('');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [globalHits, setGlobalHits] = useState([]);

  const profileMenuRef = useRef(null);
  const lastAlertIdRef = useRef(null);

  const visibleNavGroups = useMemo(() => {
    return NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => hasAnyPermission(user?.role, item.permissions)),
    })).filter((group) => group.items.length > 0);
  }, [user?.role]);

  const currentNavInfo = useMemo(() => {
    for (const group of NAV_GROUPS) {
      const match = group.items.find((item) =>
        item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
      );
      if (match) return { group: group.title, label: match.label };
    }
    return { group: 'CONSOLE', label: 'Page' };
  }, [location.pathname]);

  // Alert toast on incoming critical live attacks
  useEffect(() => {
    const latest = liveAttacks?.[0];
    if (!latest || latest.id === lastAlertIdRef.current) return;
    lastAlertIdRef.current = latest.id;
    if (latest.severity === 'CRITICAL') {
      toast(`${latest.type || 'Critical Threat'} from ${latest.sourceIp || 'unknown source'}`, {
        type: 'error',
        title: 'Critical Alert Detected',
        critical: true,
      });
    }
  }, [liveAttacks, toast]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onResize = () => {
      const mobile = window.innerWidth < 900;
      setIsMobile(mobile);
      if (!mobile) setMobileMenuOpen(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Global Keyboard shortcuts (Cmd/Ctrl+K for command palette, Escape to close)
  useEffect(() => {
    const handleKeyDown = (e) => {
      const isCmdOrCtrl = e.metaKey || e.ctrlKey;
      if (isCmdOrCtrl && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCmdPalette((prev) => !prev);
      } else if (e.key === 'Escape') {
        setShowCmdPalette(false);
        setProfileMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Load quick search entities when command palette opens
  useEffect(() => {
    if (!showCmdPalette) return;
    let active = true;
    Promise.allSettled([
      client.get('/incidents'),
      client.get('/devices'),
      client.get('/threats/blocked'),
    ]).then(([incRes, devRes, blkRes]) => {
      if (!active) return;
      const hits = [];
      if (incRes.status === 'fulfilled') {
        (incRes.value.data?.incidents || []).slice(0, 8).forEach((inc) => {
          hits.push({
            label: `${inc.id} · ${inc.title}`,
            category: 'INCIDENT',
            action: () => navigate('/incidents'),
          });
        });
      }
      if (devRes.status === 'fulfilled') {
        (devRes.value.data?.devices || []).slice(0, 6).forEach((dev) => {
          hits.push({
            label: `${dev.hostname || dev.name} (${dev.status})`,
            category: 'DEVICE',
            action: () => navigate('/devices'),
          });
        });
      }
      if (blkRes.status === 'fulfilled') {
        (blkRes.value.data?.blocked || []).slice(0, 6).forEach((ip) => {
          hits.push({
            label: `Blocked IP: ${ip}`,
            category: 'FIREWALL',
            action: () => navigate('/protection-center'),
          });
        });
      }
      setGlobalHits(hits);
    });
    return () => { active = false; };
  }, [showCmdPalette, navigate]);

  const commandItems = useMemo(() => {
    const navCommands = visibleNavGroups.flatMap((g) =>
      g.items.map((item) => ({
        label: item.label,
        category: g.title,
        action: () => navigate(item.to),
      }))
    );

    const quickActions = [
      ...(hasAnyPermission(user?.role, [PERMISSIONS.INCIDENTS_WRITE])
        ? [{ label: 'New Incident', category: 'ACTION', action: () => navigate('/incidents?new=1') }]
        : []),
      ...(hasAnyPermission(user?.role, [PERMISSIONS.THREATS_WRITE])
        ? [{ label: 'Block IP Address', category: 'ACTION', action: () => navigate('/protection-center') }]
        : []),
      { label: 'Toggle Dark / Light Theme', category: 'SETTINGS', action: () => onToggleTheme() },
      {
        label: 'Open AI Copilot Drawer (Ctrl+J)',
        category: 'AI',
        action: () => window.dispatchEvent(new Event('open-sentinel-copilot')),
      },
    ];

    return [...quickActions, ...navCommands, ...globalHits];
  }, [visibleNavGroups, globalHits, navigate, onToggleTheme, user?.role]);

  const filteredCommands = commandItems.filter((c) => {
    const q = cmdSearch.trim().toLowerCase();
    if (!q) return true;
    return c.label.toLowerCase().includes(q) || c.category.toLowerCase().includes(q);
  });

  return (
    <div className="web-app-root">
      {/* Top Global Navbar */}
      <header className="web-navbar">
        <div className="web-navbar-left">
          <button
            type="button"
            className="web-sidebar-toggle-btn"
            onClick={() => {
              if (isMobile) {
                setMobileMenuOpen((v) => !v);
              } else {
                setSidebarOpen((v) => !v);
              }
            }}
            aria-label="Toggle navigation sidebar"
            aria-expanded={isMobile ? mobileMenuOpen : sidebarOpen}
            title="Toggle Sidebar"
          >
            <MenuIcon size={18} />
          </button>

          <Link to="/" className="web-brand-link" style={{ textDecoration: 'none' }}>
            <div className="web-brand-logo-wrap">
              <ShieldIcon size={18} style={{ color: 'var(--cs-primary)' }} />
            </div>
            <span className="web-brand-title">CYBER SENTINEL</span>
            <span className="web-badge-soc">SOC</span>
          </Link>
        </div>

        <div className="web-navbar-center">
          <button
            type="button"
            className="web-search-trigger"
            onClick={() => setShowCmdPalette(true)}
            aria-label="Open command palette and global search"
            title="Command Palette & Global Search (Ctrl+K)"
          >
            <SearchIcon size={14} />
            <span>Search incidents, devices, IPs, or pages...</span>
            <span className="web-kbd">Ctrl+K</span>
          </button>

          <div
            className="web-live-status-pill"
            style={{
              background: connected
                ? 'var(--cs-success-soft)'
                : connectionState === 'connecting'
                  ? 'var(--cs-warning-soft)'
                  : 'var(--cs-danger-soft)',
              color: connected
                ? 'var(--cs-success)'
                : connectionState === 'connecting'
                  ? 'var(--cs-warning)'
                  : 'var(--cs-danger)',
              borderColor: connected
                ? 'rgba(34,197,94,0.35)'
                : connectionState === 'connecting'
                  ? 'rgba(245,158,11,0.35)'
                  : 'rgba(244,63,94,0.35)',
            }}
            title={
              connected
                ? `WebSocket LIVE (${latencyMs || 12}ms)`
                : connectionState === 'connecting'
                  ? 'Connecting to WebSocket telemetry stream'
                  : 'WebSocket disconnected'
            }
          >
            <span
              className="web-live-dot"
              style={{
                background: connected
                  ? 'var(--cs-success)'
                  : connectionState === 'connecting'
                    ? 'var(--cs-warning)'
                    : 'var(--cs-danger)',
              }}
            />
            <span>
              {connected
                ? `LIVE · ${latencyMs || 12}ms`
                : connectionState === 'connecting'
                  ? 'CONNECTING...'
                  : 'RECONNECTING'}
            </span>
          </div>
        </div>

        <div className="web-navbar-right">
          <button
            type="button"
            className="web-nav-btn"
            onClick={toggleSound}
            aria-label={soundEnabled ? 'Mute critical alert sound' : 'Unmute critical alert sound'}
            title={soundEnabled ? 'Critical alert sound: ON' : 'Critical alert sound: MUTED'}
          >
            {soundEnabled ? <Volume2Icon size={15} /> : <VolumeXIcon size={15} />}
          </button>

          <button
            type="button"
            className="web-nav-btn"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {theme === 'dark' ? <SunIcon size={15} /> : <MoonIcon size={15} />}
          </button>

          <div ref={profileMenuRef} style={{ position: 'relative' }}>
            <button
              type="button"
              className="web-profile-pill"
              onClick={() => setProfileMenuOpen((v) => !v)}
              aria-label="Operator menu"
              aria-expanded={profileMenuOpen}
            >
              <div className="web-avatar-circle">
                {user?.profilePic ? (
                  <img src={user.profilePic} alt={user?.name || 'Operator'} />
                ) : (
                  <span>{user?.name?.[0]?.toUpperCase() || 'A'}</span>
                )}
              </div>
              <span className="web-profile-name">{user?.name || 'Operator'}</span>
              <span className="web-profile-role">{user?.role || 'VIEWER'}</span>
            </button>

            {profileMenuOpen && (
              <div className="web-profile-menu" role="menu">
                <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--cs-border)', marginBottom: 4 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--cs-text)' }}>{user?.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--cs-text-muted)' }}>{user?.email}</div>
                </div>
                <button
                  type="button"
                  className="web-profile-menu-item"
                  onClick={() => { setProfileMenuOpen(false); navigate('/profile'); }}
                >
                  <UserIcon size={14} />
                  <span>Operator Profile & MFA</span>
                </button>
                {hasAnyPermission(user?.role, [PERMISSIONS.SYSTEM_READ]) && (
                  <button
                    type="button"
                    className="web-profile-menu-item"
                    onClick={() => { setProfileMenuOpen(false); navigate('/settings'); }}
                  >
                    <SlidersIcon size={14} />
                    <span>System Health</span>
                  </button>
                )}
                <div style={{ height: 1, background: 'var(--cs-border)', margin: '4px 0' }} />
                <button
                  type="button"
                  className="web-profile-menu-item logout"
                  onClick={() => { setProfileMenuOpen(false); logout(); navigate('/login'); }}
                >
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Auto-reconnect banner when WebSocket drops */}
      {!connected && (connectionState === 'reconnecting' || connectionState === 'auth_error') && (
        <div className="cs-banner" role="alert">
          <span>
            {connectionState === 'auth_error'
              ? 'Session authentication expired — please sign in again to resume real-time telemetry.'
              : 'WebSocket telemetry stream disconnected — attempting automatic reconnection...'}
          </span>
          <span style={{ fontSize: 11 }}>REST API remains available</span>
        </div>
      )}

      <div className="web-workspace-body">
        {isMobile && mobileMenuOpen && (
          <div
            className="web-sidebar-backdrop"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
        )}
        <aside className={`web-sidebar ${sidebarOpen ? '' : 'web-sidebar-collapsed'} ${mobileMenuOpen ? 'mobile-open' : ''}`}>
          <nav className="web-sidebar-nav" aria-label="Primary SOC Navigation">
            {visibleNavGroups.map((group) => (
              <div key={group.title} className="web-nav-group">
                <div className="web-nav-group-title">{group.title}</div>
                <div className="web-nav-items">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.to === '/'}
                        className={({ isActive }) => `web-nav-item ${isActive ? 'active' : ''}`}
                      >
                        <span className="web-nav-icon"><Icon size={16} /></span>
                        <span className="web-nav-label">{item.label}</span>
                        {item.badge && (
                          <span
                            className="web-nav-badge"
                            style={{
                              background: `${item.badgeColor}20`,
                              color: item.badgeColor,
                              borderColor: `${item.badgeColor}44`,
                            }}
                          >
                            {item.badge}
                          </span>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="web-sidebar-widget">
            <div className="web-widget-row">
              <span style={{ fontWeight: 700, color: 'var(--cs-text-muted)', letterSpacing: '0.06em' }}>HOST SENSOR</span>
              <span style={{ color: connected ? 'var(--cs-success)' : 'var(--cs-warning)', fontWeight: 700 }}>
                {connected ? 'LIVE' : 'POLLING'}
              </span>
            </div>
            <div className="web-widget-row">
              <span style={{ color: 'var(--cs-text-muted)' }}>CPU</span>
              <span style={{ fontWeight: 700, fontFamily: 'var(--cs-font-mono)' }}>
                {systemMetrics?.cpuUsage != null ? `${systemMetrics.cpuUsage}%` : '—'}
              </span>
            </div>
            <div className="web-progress-bar-bg">
              <div
                className="web-progress-bar-fill"
                style={{ width: `${Math.min(100, Math.max(4, systemMetrics?.cpuUsage || 0))}%` }}
              />
            </div>
            <div className="web-widget-row" style={{ marginTop: 8 }}>
              <span style={{ color: 'var(--cs-text-muted)' }}>Node</span>
              <span style={{ color: 'var(--cs-primary)', fontWeight: 700 }}>
                {systemMetrics?.hostname || 'LOCAL'}
              </span>
            </div>
          </div>
        </aside>

        {mobileMenuOpen && (
          <div
            onClick={() => setMobileMenuOpen(false)}
            style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 45 }}
          />
        )}

        <main className="web-content-viewport">
          <div style={{ padding: '14px 24px 0', maxWidth: 1480, margin: '0 auto' }}>
            <nav className="cs-breadcrumbs" aria-label="Breadcrumb">
              <Link to="/" style={{ color: 'var(--cs-text-muted)', textDecoration: 'none' }}>Console</Link>
              <ChevronRightIcon size={13} />
              <span>{currentNavInfo.group}</span>
              <ChevronRightIcon size={13} />
              <strong style={{ color: 'var(--cs-text)' }}>{currentNavInfo.label}</strong>
            </nav>
          </div>
          {children}
        </main>
      </div>

      <AIBubble />

      {showCmdPalette && (
        <div
          className="cs-backdrop"
          style={{ alignItems: 'flex-start', paddingTop: '10vh', zIndex: 9999 }}
          onClick={() => setShowCmdPalette(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Command Palette"
        >
          <div
            className="cs-modal"
            style={{ maxWidth: 600 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{
              display: 'flex', alignItems: 'center', gap: 12, padding: '14px 18px',
              borderBottom: '1px solid var(--cs-border)',
            }}>
              <SearchIcon size={17} style={{ color: 'var(--cs-primary)' }} />
              <input
                autoFocus
                type="text"
                value={cmdSearch}
                onChange={(e) => setCmdSearch(e.target.value)}
                placeholder="Jump to module, incident, device, blocked IP, or action..."
                style={{
                  flex: 1, background: 'transparent', border: 'none', outline: 'none',
                  color: 'var(--cs-text)', fontSize: 14,
                }}
              />
              <button
                type="button"
                className="cs-btn cs-btn-ghost cs-btn-sm"
                onClick={() => setShowCmdPalette(false)}
                aria-label="Close command palette"
              >
                <XIcon size={14} />
              </button>
            </div>
            <div style={{ maxHeight: 360, overflowY: 'auto', padding: 8 }}>
              {filteredCommands.length > 0 ? (
                filteredCommands.map((cmd, idx) => (
                  <button
                    key={`${cmd.category}-${cmd.label}-${idx}`}
                    type="button"
                    onClick={() => { cmd.action(); setShowCmdPalette(false); setCmdSearch(''); }}
                    style={{
                      width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      padding: '10px 12px', borderRadius: 8, border: 'none', background: 'transparent',
                      color: 'var(--cs-text)', fontSize: 13, cursor: 'pointer', textAlign: 'left',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--cs-surface-hover)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <span>{cmd.label}</span>
                    <span className="cs-badge cs-badge-neutral">{cmd.category}</span>
                  </button>
                ))
              ) : (
                <div style={{ padding: 24, textAlign: 'center', color: 'var(--cs-text-muted)', fontSize: 13 }}>
                  No matching commands or records for &ldquo;{cmdSearch}&rdquo;
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
