import { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { useRealTime } from '../context/RealTimeContext';
import { useAuth } from '../context/AuthContext';
import client from '../api/client';
import {
  Badge,
  SeverityBadge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Modal,
  useToast,
  ActivityIcon,
  AlertOctagonIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  CopyIcon,
  CpuIcon,
  DownloadIcon,
  RadarIcon,
  RefreshIcon,
  SearchIcon,
  ServerIcon,
  ShieldIcon,
} from '../components/ui';

/* ── Custom Chart Tooltip (Theme-Adaptive) ── */
const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: 'var(--cs-surface)',
      border: '1px solid var(--cs-border-strong)',
      borderRadius: 'var(--cs-radius-md)',
      padding: '10px 14px',
      boxShadow: 'var(--cs-shadow-md)',
      fontFamily: 'var(--cs-font-sans)',
      fontSize: 12,
      minWidth: 145,
      color: 'var(--cs-text)',
    }}>
      <div style={{ color: 'var(--cs-primary)', marginBottom: 6, fontWeight: 700, fontSize: 11 }}>{label}</div>
      {payload.map((item, idx) => (
        <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, margin: '3px 0' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--cs-text-muted)' }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: item.stroke || item.fill }} />
            {item.name === 'attacks' ? 'Attacks' : 'Mitigated'}
          </span>
          <strong style={{ color: 'var(--cs-text)', fontFamily: 'var(--cs-font-mono)' }}>{item.value}</strong>
        </div>
      ))}
    </div>
  );
};

/* ── Animated Counter ── */
function AnimCounter({ value, duration = 650 }) {
  const [display, setDisplay] = useState(value || 0);
  const raf = useRef(null);
  const prevVal = useRef(value || 0);

  useEffect(() => {
    const start = performance.now();
    const from = prevVal.current;
    const to = Number(value) || 0;
    const step = () => {
      const elapsed = performance.now() - start;
      const p = Math.min(elapsed / duration, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      const next = Math.round(from + (to - from) * ease);
      setDisplay(next);
      if (p < 1) {
        raf.current = requestAnimationFrame(step);
      } else {
        prevVal.current = to;
      }
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [value, duration]);

  return <>{display}</>;
}

/* ── Interactive Tactical Threat Radar Component ── */
function ThreatRadar({ attacks = [], onSelectAttack, onRequestBlock, notify }) {
  const [zoom, setZoom] = useState('1x');
  const [sweepSpeed, setSweepSpeed] = useState('3.5s');
  const [filterSeverity, setFilterSeverity] = useState('ALL');
  const [lockedTarget, setLockedTarget] = useState(null);
  const [hoveredTarget, setHoveredTarget] = useState(null);
  const [isPulsing, setIsPulsing] = useState(false);
  const [azimuth, setAzimuth] = useState(0);

  useEffect(() => {
    const durationMs = parseFloat(sweepSpeed) * 1000;
    const intervalMs = 60;
    const step = 360 / (durationMs / intervalMs);
    const timer = setInterval(() => {
      setAzimuth((prev) => (prev + step) % 360);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [sweepSpeed]);

  const handlePulse = () => {
    setIsPulsing(true);
    notify?.('Tactical high-frequency radar pulse broadcast', 'info');
    setTimeout(() => setIsPulsing(false), 1600);
  };

  const filteredList = useMemo(() => {
    const list = Array.isArray(attacks) ? attacks : [];
    return list.filter((a) => {
      if (filterSeverity === 'ALL') return true;
      if (filterSeverity === 'BLOCKED') return !!a?.blocked;
      return a?.severity === filterSeverity;
    });
  }, [attacks, filterSeverity]);

  const stats = useMemo(() => {
    const list = Array.isArray(attacks) ? attacks : [];
    return {
      total: list.length,
      crit: list.filter((a) => a?.severity === 'CRITICAL').length,
      high: list.filter((a) => a?.severity === 'HIGH').length,
      med: list.filter((a) => a?.severity === 'MEDIUM').length,
    };
  }, [attacks]);

  const radarBlips = useMemo(() => {
    const unique = filteredList.slice(0, 18);
    const zoomMultiplier = zoom === '4x' ? 2.4 : zoom === '2x' ? 1.65 : 1.0;

    return unique.map((a, i) => {
      const ipStr = String(a?.ip || a?.sourceIp || '127.0.0.1');
      const hash = ipStr.split('.').reduce((acc, oct) => (acc * 31 + parseInt(oct || 0, 10)) % 1000, i * 73);
      const angleDeg = (hash * 137.5) % 360;
      const angleRad = angleDeg * (Math.PI / 180);
      const rawDist = 18 + (hash % 70);
      const scaledDist = Math.min(88, Math.max(12, rawDist * zoomMultiplier));

      const x = 50 + (scaledDist / 2) * Math.cos(angleRad);
      const y = 50 + (scaledDist / 2) * Math.sin(angleRad);

      const col = a?.severity === 'CRITICAL' ? '#f43f5e'
        : a?.severity === 'HIGH' ? '#f59e0b'
        : a?.severity === 'MEDIUM' ? '#eab308'
        : '#10b981';

      return {
        ...a,
        ip: ipStr,
        x,
        y,
        col,
        angleDeg: Math.round(angleDeg),
        estDistanceKm: Math.round(scaledDist * 1.15),
        estLatencyMs: Math.round(10 + scaledDist * 0.8),
      };
    });
  }, [filteredList, zoom]);

  const activeTarget = lockedTarget || hoveredTarget;

  return (
    <div className="radar-wrapper">
      {/* Top HUD Telemetry Bar */}
      <div className="radar-hud-header">
        <div className="radar-hud-stat">
          <span className={`dot ${stats.crit > 0 ? 'crit' : ''}`} />
          <span style={{ fontWeight: 700, color: 'var(--cs-primary)', letterSpacing: '0.04em' }}>
            SWEEP 360°
          </span>
          <span style={{ color: 'var(--cs-text-faint)' }}>·</span>
          <span style={{ color: 'var(--cs-text-muted)', fontSize: 11, fontFamily: 'var(--cs-font-mono)' }}>
            AZM <strong style={{ color: 'var(--cs-text)' }}>{Math.round(azimuth).toString().padStart(3, '0')}°</strong>
          </span>
        </div>
        <div style={{ display: 'flex', gap: 10, fontSize: 11, fontWeight: 700 }}>
          {stats.total === 0 ? (
            <span style={{ color: 'var(--cs-success)' }}>PERIMETER CLEAN</span>
          ) : (
            <>
              <span title="Critical" style={{ color: 'var(--cs-danger)' }}>● {stats.crit}</span>
              <span title="High" style={{ color: 'var(--cs-warning)' }}>● {stats.high}</span>
              <span title="Medium" style={{ color: '#ca8a04' }}>● {stats.med}</span>
              <span title="Visible blips" style={{ color: 'var(--cs-primary)' }}>Σ {radarBlips.length}</span>
            </>
          )}
        </div>
      </div>

      {/* Radar Filter Toggles */}
      <div className="radar-btn-group" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
        {['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'BLOCKED'].map((lvl) => (
          <button
            key={lvl}
            type="button"
            onClick={() => setFilterSeverity(lvl)}
            className={`radar-ctrl-btn ${filterSeverity === lvl ? 'active' : ''}`}
          >
            {lvl}
          </button>
        ))}
      </div>

      {/* Outer Tactical Bezel (purpose-built dark radar lens for clear blip visibility in both themes) */}
      <div className="radar-bezel" style={{ '--sweep-duration': sweepSpeed }}>
        <span className="radar-compass-bearing" style={{ top: 8, left: '50%' }}>000° N</span>
        <span className="radar-compass-bearing" style={{ top: '50%', right: 8 }}>090° E</span>
        <span className="radar-compass-bearing" style={{ bottom: 8, left: '50%' }}>180° S</span>
        <span className="radar-compass-bearing" style={{ top: '50%', left: 8 }}>270° W</span>

        <div className="radar-viewport">
          <div className="radar-ring r1" />
          <div className="radar-ring r2" />
          <div className="radar-ring r3" />
          <div className="radar-ring r4" />

          <div className="radar-sector-spoke" style={{ transform: 'translate(-50%, -50%) rotate(30deg)' }} />
          <div className="radar-sector-spoke" style={{ transform: 'translate(-50%, -50%) rotate(60deg)' }} />
          <div className="radar-sector-spoke" style={{ transform: 'translate(-50%, -50%) rotate(120deg)' }} />
          <div className="radar-sector-spoke" style={{ transform: 'translate(-50%, -50%) rotate(150deg)' }} />

          <div className="radar-crosshair-x" />
          <div className="radar-crosshair-y" />
          <div className="radar-center-hub" title="Sentinel Defense Core" />
          <div className="radar-sweep" />
          {isPulsing && <div className="radar-pulse-wave" />}

          {activeTarget && (
            <svg className="radar-laser-vector">
              <line
                x1="50%"
                y1="50%"
                x2={`${activeTarget.x}%`}
                y2={`${activeTarget.y}%`}
                stroke={activeTarget.col || '#f43f5e'}
                strokeWidth="1.5"
                strokeDasharray="4 3"
                opacity="0.85"
              />
            </svg>
          )}

          {radarBlips.map((blip, idx) => {
            const isSelected = lockedTarget?.ip === blip.ip;
            return (
              <div
                key={blip.id || idx}
                className={`radar-blip ${isSelected ? 'active-target' : ''}`}
                style={{
                  left: `${blip.x}%`,
                  top: `${blip.y}%`,
                  background: blip.col,
                  color: blip.col,
                }}
                onMouseEnter={() => setHoveredTarget(blip)}
                onMouseLeave={() => setHoveredTarget(null)}
                onClick={() => {
                  setLockedTarget((prev) => (prev?.ip === blip.ip ? null : blip));
                  onSelectAttack?.(blip);
                }}
                title={`${blip.type} · ${blip.ip} (${blip.severity})`}
              >
                {isSelected && <div className="radar-target-reticle" />}
              </div>
            );
          })}
        </div>
      </div>

      {/* Target Intelligence HUD Card */}
      {activeTarget ? (
        <div className="radar-hud-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ color: 'var(--cs-danger)', fontWeight: 700, fontSize: 11 }}>
                TARGET {lockedTarget?.ip === activeTarget.ip ? 'LOCKED' : 'TRACKED'}
              </span>
              <SeverityBadge severity={activeTarget.severity || 'LOW'} />
            </div>
            <button
              type="button"
              onClick={() => { setLockedTarget(null); setHoveredTarget(null); }}
              style={{ background: 'transparent', border: 'none', color: 'var(--cs-text-muted)', cursor: 'pointer', fontSize: 13 }}
              aria-label="Clear target lock"
            >
              ✕
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 11.5 }}>
            <div>
              <div style={{ color: 'var(--cs-text-faint)', fontSize: 10, fontWeight: 600 }}>IP ADDRESS</div>
              <div style={{ color: 'var(--cs-primary)', fontWeight: 700, fontFamily: 'var(--cs-font-mono)' }}>{activeTarget.ip}</div>
            </div>
            <div>
              <div style={{ color: 'var(--cs-text-faint)', fontSize: 10, fontWeight: 600 }}>THREAT VECTOR</div>
              <div style={{ color: 'var(--cs-text)', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {activeTarget.type}
              </div>
            </div>
            <div>
              <div style={{ color: 'var(--cs-text-faint)', fontSize: 10, fontWeight: 600 }}>BEARING &amp; RANGE</div>
              <div style={{ color: 'var(--cs-text-muted)' }}>
                {activeTarget.angleDeg}° · {activeTarget.estDistanceKm} km ({activeTarget.estLatencyMs} ms)
              </div>
            </div>
            <div>
              <div style={{ color: 'var(--cs-text-faint)', fontSize: 10, fontWeight: 600 }}>ORIGIN</div>
              <div style={{ color: 'var(--cs-text-muted)' }}>
                {activeTarget.location || 'Local'} · {activeTarget.protocol || 'TCP'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 10, paddingTop: 8, borderTop: '1px solid var(--cs-border)' }}>
            <Button
              size="sm"
              variant="danger"
              style={{ flex: 1 }}
              disabled={!!activeTarget.blocked}
              onClick={(e) => {
                e.stopPropagation();
                onRequestBlock?.(activeTarget.ip);
              }}
            >
              {activeTarget.blocked ? 'Mitigated' : 'Quick Block IP'}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => onSelectAttack?.(activeTarget)}>
              Details
            </Button>
          </div>
        </div>
      ) : (
        <div style={{ textAlign: 'center', fontSize: 11, color: 'var(--cs-text-faint)' }}>
          Click or hover any radar blip to inspect or lock a target
        </div>
      )}

      {/* Radar Controls Strip */}
      <div className="radar-controls-strip">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 10.5, color: 'var(--cs-text-muted)', fontWeight: 700 }}>ZOOM</span>
          <div className="radar-btn-group">
            {['1x', '2x', '4x'].map((z) => (
              <button key={z} type="button" className={`radar-ctrl-btn ${zoom === z ? 'active' : ''}`} onClick={() => setZoom(z)}>
                {z}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 10.5, color: 'var(--cs-text-muted)', fontWeight: 700 }}>SWEEP</span>
          <div className="radar-btn-group">
            {[
              { label: 'FAST', speed: '2s' },
              { label: 'NORM', speed: '3.5s' },
              { label: 'DEEP', speed: '7s' },
            ].map((s) => (
              <button
                key={s.speed}
                type="button"
                className={`radar-ctrl-btn ${sweepSpeed === s.speed ? 'active' : ''}`}
                onClick={() => setSweepSpeed(s.speed)}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <button type="button" onClick={handlePulse} className="radar-ctrl-btn active" title="Send radar sonar ping">
          Pulse
        </button>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const {
    connected,
    connectionState,
    latencyMs,
    systemMetrics,
    attackFeed,
    timeline,
    blockedCount,
    attacksPerMinute,
    liveAttackCount,
    intelStatus,
    blockIp,
    auditHostSockets,
    simulateAttackWave,
    resetThreats,
  } = useRealTime();

  const [selectedSeverity, setSelectedSeverity] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAttack, setSelectedAttack] = useState(null);
  const [simulating, setSimulating] = useState(false);
  const [selectedScenario, setSelectedScenario] = useState('');
  const [copiedIp, setCopiedIp] = useState('');
  const [viewMode, setViewMode] = useState('radar');
  const [isFeedPaused, setIsFeedPaused] = useState(false);
  const [pausedFeedSnapshot, setPausedFeedSnapshot] = useState(null);
  const [socSummary, setSocSummary] = useState({ openIncidents: 0, activeDevices: 0, blockedIps: 0 });
  const [confirmBlockIp, setConfirmBlockIp] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const notify = (message, type = 'info') => {
    toast(message, { type });
  };

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      client.get('/incidents'),
      client.get('/devices'),
      client.get('/threats/blocked'),
    ]).then(([incRes, devRes, blkRes]) => {
      if (!active) return;
      const openIncidents = incRes.status === 'fulfilled'
        ? (incRes.value.data?.incidents || []).filter((i) => i.status !== 'CLOSED' && i.status !== 'RESOLVED').length
        : 0;
      const activeDevices = devRes.status === 'fulfilled'
        ? (devRes.value.data?.devices || []).filter((d) => d.status === 'ACTIVE').length
        : 0;
      const blockedIps = blkRes.status === 'fulfilled'
        ? (blkRes.value.data?.blocked || []).length
        : 0;
      setSocSummary({ openIncidents, activeDevices, blockedIps });
    });
    return () => { active = false; };
  }, [liveAttackCount, blockedCount]);

  const handleCopyIp = (ip) => {
    navigator.clipboard.writeText(ip);
    setCopiedIp(ip);
    notify(`IP ${ip} copied to clipboard`, 'success');
    setTimeout(() => setCopiedIp(''), 2000);
  };

  const handleConfirmBlock = () => {
    if (!confirmBlockIp) return;
    blockIp(confirmBlockIp);
    notify(`IP ${confirmBlockIp} blocked at host firewall`, 'success');
    if (selectedAttack?.ip === confirmBlockIp) {
      setSelectedAttack(null);
    }
    setConfirmBlockIp(null);
  };

  const handleSimulateWave = () => {
    setSimulating(true);
    simulateAttackWave(selectedScenario ? { scenario: selectedScenario } : undefined);
    notify(
      selectedScenario
        ? `Dispatched ${selectedScenario.replace(/_/g, ' ')} simulation wave`
        : 'Simulation threat wave dispatched to detection pipeline',
      'warning'
    );
    setTimeout(() => setSimulating(false), 700);
  };

  const handleHostAudit = () => {
    setSimulating(true);
    auditHostSockets?.();
    notify('Auditing active host TCP/UDP sockets...', 'info');
    setTimeout(() => setSimulating(false), 700);
  };

  const handleSimulateScenario = (scenario, label) => {
    setSelectedScenario(scenario);
    if (!scenario) {
      notify('Simulation scenario cleared', 'info');
      return;
    }
    setSimulating(true);
    simulateAttackWave({ scenario });
    notify(`Simulation active: ${label}`, 'warning');
    setTimeout(() => setSimulating(false), 700);
  };

  const togglePauseFeed = () => {
    if (!isFeedPaused) {
      setPausedFeedSnapshot([...attackFeed]);
      setIsFeedPaused(true);
      notify('Live stream paused for inspection', 'info');
    } else {
      setIsFeedPaused(false);
      setPausedFeedSnapshot(null);
      notify('Live stream resumed', 'success');
    }
  };

  const displayFeed = isFeedPaused && pausedFeedSnapshot ? pausedFeedSnapshot : attackFeed;

  const filteredAttacks = useMemo(() => {
    return (displayFeed || []).filter((a) => {
      if (selectedSeverity !== 'ALL' && a.severity !== selectedSeverity) return false;
      if (statusFilter === 'BLOCKED' && !a.blocked) return false;
      if (statusFilter === 'ACTIVE' && a.blocked) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const hit = [a.ip, a.sourceIp, a.type, a.location, a.protocol, a.processName]
          .some((field) => String(field || '').toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [displayFeed, selectedSeverity, statusFilter, searchQuery]);

  const chartData = useMemo(() => {
    if (!timeline || timeline.length === 0) return [];
    return timeline.map((t) => ({
      hour: t.hour,
      attacks: t.attacks || 0,
      blocked: t.blocked || 0,
    }));
  }, [timeline]);

  const handleExportAuditReport = () => {
    const report = {
      project: 'Cyber Sentinel SOC / SIEM / EDR',
      generatedAt: new Date().toISOString(),
      operator: { name: user?.name || 'Operator', role: user?.role || 'SOC_ANALYST' },
      systemHealth: {
        host: systemMetrics?.hostname || 'LOCAL-NODE',
        cpuUsage: systemMetrics?.cpuUsage != null ? `${systemMetrics.cpuUsage}%` : '—',
        ramUsage: systemMetrics?.memoryUsage != null ? `${systemMetrics.memoryUsage}%` : '—',
        status: connected ? 'ONLINE' : connectionState,
        latencyMs: `${latencyMs}ms`,
      },
      threatPosture: {
        threatScore: systemMetrics?.threatScore ?? 0,
        attacksPerMinute,
        liveAttackCount,
        blockedCount,
        activeIocPoolSize: intelStatus?.iocCount || 0,
      },
      recentVectors: (attackFeed || []).slice(0, 20),
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cyber_sentinel_soc_report_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify('SOC audit report exported as JSON', 'success');
  };

  const threatScore = systemMetrics?.threatScore ?? 0;
  const criticalCount = (attackFeed || []).filter((a) => a.severity === 'CRITICAL').length;
  const totalBlocked = Math.max(socSummary.blockedIps, blockedCount || 0);
  const blockRate = liveAttackCount > 0 ? Math.min(100, Math.round((blockedCount / liveAttackCount) * 100)) : 100;
  const riskLabel = threatScore >= 60 ? 'CRITICAL' : threatScore >= 30 ? 'ELEVATED' : 'SECURE';
  const riskTone = threatScore >= 60 ? 'danger' : threatScore >= 30 ? 'warning' : 'success';

  const hostHardware = [
    {
      label: 'Processor (CPU)',
      primary: systemMetrics?.cpu?.model || 'Host CPU',
      detail: `${systemMetrics?.cpu?.cores || 4} cores · ${systemMetrics?.cpuUsage ?? 0}% load`,
      pct: systemMetrics?.cpuUsage ?? 0,
      color: 'var(--cs-primary)',
    },
    {
      label: 'Memory (RAM)',
      primary: systemMetrics?.memoryTotalMb ? `${(systemMetrics.memoryTotalMb / 1024).toFixed(1)} GB Total` : 'System RAM',
      detail: systemMetrics?.memoryUsedMb
        ? `${(systemMetrics.memoryUsedMb / 1024).toFixed(1)} GB used (${systemMetrics.memoryUsage || 0}%)`
        : 'Monitoring RAM',
      pct: systemMetrics?.memoryUsage ?? 0,
      color: 'var(--cs-info)',
    },
    {
      label: 'Storage Drive',
      primary: systemMetrics?.disk?.mount ? `${systemMetrics.disk.mount} Volume` : 'Primary Disk',
      detail: systemMetrics?.disk
        ? `${systemMetrics.disk.usedGb} / ${systemMetrics.disk.totalGb} GB (${systemMetrics.disk.usagePercent}%)`
        : 'Monitoring storage',
      pct: systemMetrics?.disk?.usagePercent ?? 0,
      color: 'var(--cs-success)',
    },
    {
      label: 'Network Adapter',
      primary: systemMetrics?.linkedDevices?.find((d) => !d.internal)?.ip || '127.0.0.1',
      detail: `${systemMetrics?.linkedDevices?.find((d) => !d.internal)?.type || 'Host Interface'} · ${systemMetrics?.listeningPorts?.length || 0} listeners`,
      pct: null,
      color: 'var(--cs-warning)',
    },
  ];

  return (
    <div className="cs-page">
      {/* Header */}
      <div className="cs-page-header">
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', color: 'var(--cs-primary)', textTransform: 'uppercase', marginBottom: 4 }}>
            Live SOC Radar · Command Console
          </div>
          <h1 className="cs-page-title">Operational Threat Matrix</h1>
          <p className="cs-page-subtitle">
            Continuous host telemetry, real-time socket inspection against ThreatFox &amp; CISA KEV indicators, and human-approved containment.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Badge tone={connected ? 'success' : connectionState === 'auth_error' ? 'danger' : 'warning'}>
            <ActivityIcon size={12} />
            {connected ? `Live Sync · ${latencyMs}ms` : connectionState === 'auth_error' ? 'Auth Error' : 'Standby'}
          </Badge>
          <Badge tone="neutral">
            <ShieldIcon size={12} />
            {intelStatus?.iocCount || 0} Active IOCs
          </Badge>
        </div>
      </div>

      {/* Auth recovery banner */}
      {connectionState === 'auth_error' && (
        <Card
          style={{ marginBottom: 18, borderColor: 'var(--cs-danger)', background: 'var(--cs-danger-soft)' }}
          bodyStyle={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, padding: '12px 18px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--cs-danger)', fontSize: 13 }}>
            <AlertTriangleIcon size={18} />
            <span>
              <strong>Session expired:</strong> Re-authenticate to restore live SOC telemetry streaming.
            </span>
          </div>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              localStorage.removeItem('cs_token');
              localStorage.removeItem('cs_refresh_token');
              localStorage.removeItem('cs_user');
              window.location.href = '/login';
            }}
          >
            Sign In Again
          </Button>
        </Card>
      )}

      {/* Primary KPI Row (Single clean row, interactive drill-down) */}
      <div className="cs-grid-kpi" style={{ marginBottom: 18 }}>
        <Card style={{ cursor: 'pointer' }} bodyStyle={{ padding: 16 }}>
          <div onClick={() => navigate('/incidents')}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 11.5, color: 'var(--cs-text-muted)', fontWeight: 700 }}>OPEN INCIDENTS</span>
              <AlertTriangleIcon size={15} style={{ color: socSummary.openIncidents > 0 ? 'var(--cs-warning)' : 'var(--cs-success)' }} />
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: socSummary.openIncidents > 0 ? 'var(--cs-warning)' : 'var(--cs-success)' }}>
              <AnimCounter value={socSummary.openIncidents} />
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--cs-text-faint)', marginTop: 4 }}>Click to triage queue →</div>
          </div>
        </Card>

        <Card style={{ cursor: 'pointer' }} bodyStyle={{ padding: 16 }}>
          <div onClick={() => setSelectedSeverity((prev) => (prev === 'CRITICAL' ? 'ALL' : 'CRITICAL'))}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 11.5, color: 'var(--cs-text-muted)', fontWeight: 700 }}>CRITICAL ALERTS</span>
              <AlertOctagonIcon size={15} style={{ color: criticalCount > 0 ? 'var(--cs-danger)' : 'var(--cs-text-muted)' }} />
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: criticalCount > 0 ? 'var(--cs-danger)' : 'var(--cs-text)' }}>
              <AnimCounter value={criticalCount} />
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--cs-text-faint)', marginTop: 4 }}>
              {selectedSeverity === 'CRITICAL' ? 'Filter active (click to clear)' : 'Click to filter feed'}
            </div>
          </div>
        </Card>

        <Card style={{ cursor: 'pointer' }} bodyStyle={{ padding: 16 }}>
          <div onClick={() => setStatusFilter((prev) => (prev === 'BLOCKED' ? 'ALL' : 'BLOCKED'))}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 11.5, color: 'var(--cs-text-muted)', fontWeight: 700 }}>BLOCKED IPs</span>
              <ShieldIcon size={15} style={{ color: 'var(--cs-primary)' }} />
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--cs-primary)' }}>
              <AnimCounter value={totalBlocked} />
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--cs-text-faint)', marginTop: 4 }}>
              {blockRate}% mitigation rate
            </div>
          </div>
        </Card>

        <Card style={{ cursor: 'pointer' }} bodyStyle={{ padding: 16 }}>
          <div onClick={() => navigate('/devices')}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 11.5, color: 'var(--cs-text-muted)', fontWeight: 700 }}>ACTIVE DEVICES</span>
              <ServerIcon size={15} style={{ color: 'var(--cs-success)' }} />
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--cs-success)' }}>
              <AnimCounter value={socSummary.activeDevices} />
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--cs-text-faint)', marginTop: 4 }}>Enrolled EDR fleet →</div>
          </div>
        </Card>

        <Card bodyStyle={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 11.5, color: 'var(--cs-text-muted)', fontWeight: 700 }}>THREAT SCORE</span>
            <Badge tone={riskTone}>{riskLabel}</Badge>
          </div>
          <div style={{ fontSize: 28, fontWeight: 800, color: threatScore >= 60 ? 'var(--cs-danger)' : threatScore >= 30 ? 'var(--cs-warning)' : 'var(--cs-primary)' }}>
            <AnimCounter value={threatScore} />
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--cs-text-faint)' }}>/100</span>
          </div>
          <div style={{ height: 5, background: 'var(--cs-bg-subtle)', borderRadius: 4, marginTop: 8, overflow: 'hidden' }}>
            <div style={{
              width: `${Math.min(100, Math.max(4, threatScore))}%`,
              height: '100%',
              background: threatScore >= 60 ? 'var(--cs-danger)' : threatScore >= 30 ? 'var(--cs-warning)' : 'var(--cs-success)',
              borderRadius: 4,
              transition: 'width 0.4s ease',
            }} />
          </div>
        </Card>
      </div>

      {/* Unified Command & Simulation Bar */}
      <div className="soc-command-strip">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--cs-text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Controls
          </span>
          <Button size="sm" variant="secondary" icon={SearchIcon} onClick={handleHostAudit} disabled={simulating}>
            Audit Real Sockets
          </Button>
          <Button size="sm" variant="secondary" icon={DownloadIcon} onClick={handleExportAuditReport}>
            Export Report
          </Button>
          <Button
            size="sm"
            variant={isFeedPaused ? 'primary' : 'secondary'}
            icon={ActivityIcon}
            onClick={togglePauseFeed}
          >
            {isFeedPaused ? 'Resume Stream' : 'Pause Stream'}
          </Button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Badge tone={selectedScenario ? 'danger' : 'warning'}>
            {selectedScenario ? 'Scenario Active' : 'Simulation'}
          </Badge>
          <Button size="sm" variant="secondary" icon={RadarIcon} onClick={handleSimulateWave} disabled={simulating}>
            {simulating ? 'Dispatching...' : selectedScenario ? 'Re-run Scenario' : 'Simulate Wave'}
          </Button>
          <select
            className="cs-select"
            style={{ padding: '5px 10px', fontSize: 12, fontWeight: 600 }}
            value={selectedScenario}
            aria-label="Run attack simulation scenario"
            onChange={(e) => {
              const val = e.target.value;
              const label = e.target.options[e.target.selectedIndex].text;
              handleSimulateScenario(val, label);
            }}
          >
            <option value="">{selectedScenario ? 'Clear Scenario (Off)' : 'Scenario...'}</option>
            <option value="COBALT_STRIKE">Cobalt Strike C2 Beacon (T1071.001)</option>
            <option value="BRUTE_FORCE">SSH Brute Force Spray (T1110.001)</option>
            <option value="SQL_INJECTION">SQL Injection Exploit (T1190)</option>
            <option value="RANSOMWARE">Ransomware Shadow Deletion (T1486)</option>
          </select>
          {selectedScenario && (
            <Button size="sm" variant="secondary" onClick={() => handleSimulateScenario('', '')}>
              Stop
            </Button>
          )}
          <Button size="sm" variant="ghost" icon={RefreshIcon} onClick={() => setConfirmReset(true)}>
            Reset Logs
          </Button>
        </div>
      </div>

      {/* Compact Local Host Sensor Strip */}
      <Card
        style={{ marginBottom: 20 }}
        bodyStyle={{ padding: 16 }}
        title={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <CpuIcon size={16} style={{ color: 'var(--cs-primary)' }} />
            Local Host Sensor · {systemMetrics?.hostname || 'LOCAL-NODE'}
          </span>
        }
        subtitle={`${systemMetrics?.platform === 'win32' ? 'Microsoft Windows' : systemMetrics?.platform || 'Host OS'} (${systemMetrics?.arch || 'x64'}) · Uptime ${systemMetrics?.uptimeDays ? `${systemMetrics.uptimeDays}d ${systemMetrics?.uptimeHours || 0}h` : `${systemMetrics?.uptimeHours || 0}h ${systemMetrics?.uptimeMinutes || 0}m`}`}
        actions={
          <>
            <Badge tone="success">
              <CheckCircleIcon size={12} />
              Live Introspection
            </Badge>
            <Badge tone="info">
              Health {systemMetrics?.networkHealth ?? 99}%
            </Badge>
          </>
        }
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
          {hostHardware.map((hw) => (
            <div
              key={hw.label}
              style={{
                background: 'var(--cs-surface-elevated)',
                border: '1px solid var(--cs-border)',
                borderRadius: 'var(--cs-radius-md)',
                padding: '12px 14px',
              }}
            >
              <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--cs-text-faint)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
                {hw.label}
              </div>
              <div
                style={{ fontSize: 13, fontWeight: 700, fontFamily: 'var(--cs-font-mono)', color: hw.color, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                title={hw.primary}
              >
                {hw.primary}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--cs-text-muted)', marginTop: 3 }}>
                {hw.detail}
              </div>
              {hw.pct !== null && (
                <div style={{ height: 4, background: 'var(--cs-bg-subtle)', borderRadius: 4, marginTop: 8, overflow: 'hidden' }}>
                  <div style={{ width: `${Math.min(100, hw.pct)}%`, height: '100%', background: hw.color, borderRadius: 4, transition: 'width 0.4s ease' }} />
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* Center 2-Column Interactive Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 20, marginBottom: 22 }}>
        {/* Left: Threat Radar / Matrix */}
        <div className="threat-radar-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 14 }}>
            <div>
              <h2 className="cs-card-title" style={{ fontSize: 15 }}>
                {viewMode === 'radar' ? 'Geospatial Threat Topology' : 'Vector Origin Matrix'}
              </h2>
              <p className="cs-card-subtitle">Polar vector projection &amp; real-time IOC mapping</p>
            </div>
            <div className="cs-tabs" style={{ padding: 3 }}>
              <button type="button" className={`cs-tab ${viewMode === 'radar' ? 'active' : ''}`} style={{ padding: '4px 10px', fontSize: 11.5 }} onClick={() => setViewMode('radar')}>
                Radar
              </button>
              <button type="button" className={`cs-tab ${viewMode === 'matrix' ? 'active' : ''}`} style={{ padding: '4px 10px', fontSize: 11.5 }} onClick={() => setViewMode('matrix')}>
                Matrix
              </button>
            </div>
          </div>

          {viewMode === 'radar' ? (
            <ThreatRadar
              attacks={displayFeed}
              onSelectAttack={setSelectedAttack}
              onRequestBlock={(ip) => setConfirmBlockIp(ip)}
              notify={notify}
            />
          ) : (
            <div className="vector-matrix">
              {(displayFeed || []).slice(0, 16).map((node, idx) => (
                <div
                  key={node.id || idx}
                  className="vector-node"
                  onClick={() => setSelectedAttack(node)}
                  style={{ cursor: 'pointer' }}
                >
                  <div className="vector-node-header">
                    <span className="vector-node-ip">{node.ip || node.sourceIp || '127.0.0.1'}</span>
                    <SeverityBadge severity={node.severity || 'LOW'} />
                  </div>
                  <div className="vector-node-type">{node.type}</div>
                  <div style={{ fontSize: 10.5, color: 'var(--cs-text-faint)' }}>
                    {node.processName ? `${node.processName} · ` : ''}{node.protocol || 'TCP'} · {node.location || 'Local'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Attack Velocity & Mitigation Timeline */}
        <Card
          style={{ display: 'flex', flexDirection: 'column' }}
          title="Attack Velocity & Mitigation"
          subtitle="24-hour telemetry correlation trend"
          actions={
            <>
              <Badge tone="danger">{attacksPerMinute || 0}/min</Badge>
              <Badge tone="success">{blockRate}% Mitigated</Badge>
            </>
          }
          bodyStyle={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}
        >
          <div style={{ flex: 1, minHeight: 270, width: '100%' }}>
            <ResponsiveContainer width="100%" height={270} minWidth={0}>
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="attackGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="blockedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--cs-border)" />
                <XAxis dataKey="hour" stroke="var(--cs-text-faint)" fontSize={11} tickLine={false} axisLine={false} interval={3} />
                <YAxis stroke="var(--cs-text-faint)" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="attacks" name="attacks" stroke="#f43f5e" strokeWidth={2} fillOpacity={1} fill="url(#attackGrad)" dot={false} activeDot={{ r: 5 }} />
                <Area type="monotone" dataKey="blocked" name="blocked" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#blockedGrad)" dot={false} activeDot={{ r: 5 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            paddingTop: 12,
            borderTop: '1px solid var(--cs-border)',
            fontSize: 12,
            color: 'var(--cs-text-muted)',
          }}>
            <span>Detected Events: <strong style={{ color: 'var(--cs-text)' }}>{liveAttackCount || 0}</strong></span>
            <span>Mitigated: <strong style={{ color: 'var(--cs-success)' }}>{blockedCount || 0}</strong></span>
            <span>Active IOCs: <strong style={{ color: 'var(--cs-primary)' }}>{intelStatus?.iocCount || 0}</strong></span>
          </div>
        </Card>
      </div>

      {/* Live Incident Stream & Firewall Intercept */}
      <Card
        noPadding
        title={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            Live Incident Stream &amp; Firewall Intercept
            <Badge tone="info">{filteredAttacks.length}</Badge>
            {isFeedPaused && <Badge tone="warning">Paused</Badge>}
          </span>
        }
        subtitle="Click any row to inspect MITRE ATT&CK context and evidence"
        actions={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative' }}>
              <SearchIcon size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--cs-text-faint)', pointerEvents: 'none' }} />
              <input
                type="text"
                className="cs-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter IP, threat, protocol..."
                style={{ paddingLeft: 30, fontSize: 12.5, width: 210 }}
              />
            </div>

            <div className="cs-tabs">
              {['ALL', 'CRITICAL', 'HIGH', 'MEDIUM'].map((sev) => (
                <button
                  key={sev}
                  type="button"
                  className={`cs-tab ${selectedSeverity === sev ? 'active' : ''}`}
                  style={{ padding: '4px 9px', fontSize: 11 }}
                  onClick={() => setSelectedSeverity(sev)}
                >
                  {sev}
                </button>
              ))}
            </div>

            <div className="cs-tabs">
              {['ALL', 'BLOCKED', 'ACTIVE'].map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`cs-tab ${statusFilter === st ? 'active' : ''}`}
                  style={{ padding: '4px 9px', fontSize: 11 }}
                  onClick={() => setStatusFilter(st)}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        }
      >

        <div style={{ overflowX: 'auto', maxHeight: 420 }}>
          {filteredAttacks.length === 0 ? (
            <div style={{ padding: 28 }}>
              <EmptyState
                icon={ShieldIcon}
                title={attackFeed?.length ? 'No matching events' : 'Local host secure — zero active threats'}
                description={
                  attackFeed?.length
                    ? 'No telemetry hooks matched your current search or severity filter.'
                    : `All inspected sockets on ${systemMetrics?.hostname || 'this host'} are clean with no malicious IOC matches.`
                }
                action={
                  attackFeed?.length ? (
                    <Button size="sm" variant="secondary" onClick={() => { setSelectedSeverity('ALL'); setStatusFilter('ALL'); setSearchQuery(''); }}>
                      Clear Filters
                    </Button>
                  ) : null
                }
              />
            </div>
          ) : (
            <table className="cyber-stream-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Threat Vector</th>
                  <th>Remote Host / IP</th>
                  <th>Location</th>
                  <th>Protocol</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredAttacks.map((item, idx) => {
                  const displayIp = item.ip || item.sourceIp || '127.0.0.1';
                  const displayLoc = item.location || (item.city && item.country ? `${item.city}, ${item.country}` : item.country || 'Host Node');
                  const isBlocked = !!item.blocked;
                  const isCleanSocket = item.severity === 'LOW';
                  return (
                    <tr
                      key={item.id || idx}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setSelectedAttack({ ...item, ip: displayIp, location: displayLoc })}
                    >
                      <td style={{ fontFamily: 'var(--cs-font-mono)', fontSize: 11.5, color: 'var(--cs-text-muted)', whiteSpace: 'nowrap' }}>
                        {item.timestamp ? (item.timestamp.includes('T') ? new Date(item.timestamp).toLocaleTimeString() : item.timestamp) : 'Just now'}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--cs-text)' }}>{item.type || 'Monitored Socket'}</div>
                        {item.processName && (
                          <div style={{ fontSize: 11, color: 'var(--cs-text-faint)' }}>
                            {item.processName} · PID {item.pid || 'Kernel'}
                          </div>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handleCopyIp(displayIp); }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            background: 'transparent',
                            border: 'none',
                            padding: 0,
                            fontFamily: 'var(--cs-font-mono)',
                            fontSize: 12,
                            fontWeight: 700,
                            color: copiedIp === displayIp ? 'var(--cs-success)' : 'var(--cs-primary)',
                            cursor: 'pointer',
                          }}
                          title="Copy IP address"
                        >
                          <span>{copiedIp === displayIp ? 'Copied' : displayIp}</span>
                          <CopyIcon size={12} />
                        </button>
                      </td>
                      <td style={{ color: 'var(--cs-text-muted)' }}>{displayLoc}</td>
                      <td>
                        <Badge tone="neutral">{item.protocol || 'TCP'}</Badge>
                      </td>
                      <td>
                        <SeverityBadge severity={item.severity || 'LOW'} />
                      </td>
                      <td>
                        {isBlocked ? (
                          <Badge tone="success">Contained</Badge>
                        ) : isCleanSocket ? (
                          <Badge tone="info">Monitored</Badge>
                        ) : (
                          <Badge tone="danger">Active</Badge>
                        )}
                      </td>
                      <td>
                        <Button
                          size="sm"
                          variant={isBlocked ? 'ghost' : 'danger'}
                          disabled={isBlocked}
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmBlockIp(displayIp);
                          }}
                        >
                          {isBlocked ? 'Mitigated' : 'Block IP'}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {/* Attack Telemetry Inspector Modal */}
      <Modal
        open={Boolean(selectedAttack)}
        onClose={() => setSelectedAttack(null)}
        title="Threat Event Telemetry"
        subtitle={selectedAttack ? `Event ID: ${selectedAttack.id || 'NODE-EVT'}` : undefined}
        footer={
          selectedAttack && (
            <>
              <Button variant="secondary" onClick={() => setSelectedAttack(null)}>Close</Button>
              <Button
                variant="danger"
                disabled={Boolean(selectedAttack.blocked)}
                onClick={() => setConfirmBlockIp(selectedAttack.ip)}
              >
                {selectedAttack.blocked ? 'Already Mitigated' : 'Block Remote IP'}
              </Button>
            </>
          )
        }
      >
        {selectedAttack && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {[
                ['Threat Classification', selectedAttack.type || 'Telemetry Event', false],
                ['Remote Host / IP', selectedAttack.ip, true],
                ['Protocol', selectedAttack.protocol || 'TCP', false],
                ['Origin Geo', selectedAttack.location || 'Local Interface', false],
              ].map(([lbl, val, isMono]) => (
                <div
                  key={lbl}
                  style={{
                    background: 'var(--cs-surface-elevated)',
                    borderRadius: 'var(--cs-radius-sm)',
                    padding: '10px 12px',
                    border: '1px solid var(--cs-border)',
                  }}
                >
                  <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--cs-text-faint)', textTransform: 'uppercase', marginBottom: 4 }}>{lbl}</div>
                  <div style={{ fontWeight: 600, fontSize: 13, fontFamily: isMono ? 'var(--cs-font-mono)' : 'inherit', color: isMono ? 'var(--cs-primary)' : 'var(--cs-text)' }}>
                    {val}
                  </div>
                </div>
              ))}

              <div style={{ background: 'var(--cs-surface-elevated)', borderRadius: 'var(--cs-radius-sm)', padding: '10px 12px', border: '1px solid var(--cs-border)' }}>
                <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--cs-text-faint)', textTransform: 'uppercase', marginBottom: 6 }}>Severity</div>
                <SeverityBadge severity={selectedAttack.severity || 'LOW'} />
              </div>

              <div style={{ background: 'var(--cs-surface-elevated)', borderRadius: 'var(--cs-radius-sm)', padding: '10px 12px', border: '1px solid var(--cs-border)' }}>
                <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--cs-text-faint)', textTransform: 'uppercase', marginBottom: 6 }}>Firewall Status</div>
                <Badge tone={selectedAttack.blocked ? 'success' : 'danger'}>
                  {selectedAttack.blocked ? 'Contained' : 'Active'}
                </Badge>
              </div>
            </div>

            <div style={{
              background: 'var(--cs-info-soft)',
              border: '1px solid rgba(96, 165, 250, 0.3)',
              borderRadius: 'var(--cs-radius-md)',
              padding: '12px 14px',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--cs-info)' }}>
                  MITRE ATT&amp;CK Tactical Mapping
                </span>
                <Badge tone="info">
                  {selectedAttack.mitreTactic || (selectedAttack.type?.includes('SQL') ? 'INITIAL ACCESS (T1190)' : selectedAttack.type?.includes('Brute') ? 'CREDENTIAL ACCESS (T1110)' : 'EXECUTION (T1059)')}
                </Badge>
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--cs-text)', fontWeight: 600 }}>
                {selectedAttack.mitreTechnique || (selectedAttack.type?.includes('SQL') ? 'Exploit Public-Facing Application' : selectedAttack.type?.includes('Brute') ? 'Brute Force: Password Guessing' : 'Command and Scripting Interpreter')}
              </div>
              {selectedAttack.evidence && (
                <pre style={{
                  marginTop: 8,
                  padding: 8,
                  borderRadius: 6,
                  background: 'var(--cs-bg-subtle)',
                  color: 'var(--cs-text-muted)',
                  fontSize: 11,
                  overflowX: 'auto',
                }}>
                  {typeof selectedAttack.evidence === 'object' ? JSON.stringify(selectedAttack.evidence, null, 2) : selectedAttack.evidence}
                </pre>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Block IP Confirmation */}
      <ConfirmDialog
        open={Boolean(confirmBlockIp)}
        onClose={() => setConfirmBlockIp(null)}
        onConfirm={handleConfirmBlock}
        title="Confirm Host IP Block"
        message={`Add firewall containment rule to block remote host ${confirmBlockIp}? This action will be recorded in the immutable audit trail.`}
        confirmLabel="Block IP"
        danger
      />

      {/* Reset Threat Logs Confirmation */}
      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          resetThreats?.();
          setSelectedScenario('');
          setConfirmReset(false);
          notify('Local telemetry feed reset cleanly', 'success');
        }}
        title="Reset Local Threat Feed"
        message="Clear the current dashboard telemetry stream and reset local session threat counters?"
        confirmLabel="Reset Feed"
        danger
      />
    </div>
  );
}
