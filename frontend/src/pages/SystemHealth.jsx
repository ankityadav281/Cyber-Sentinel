import { useState, useEffect, useCallback } from 'react';
import client from '../api/client';
import { Button, Card, Badge, Skeleton, RefreshIcon, ServerIcon, ShieldIcon } from '../components/ui';

export default function SystemHealth() {
  const [health, setHealth] = useState(null);
  const [ready, setReady] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchHealth = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [hRes, rRes] = await Promise.all([
        client.get('/health'),
        client.get('/ready'),
      ]);
      setHealth(hRes.data);
      setReady(rRes.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to query /api/health');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHealth();
  }, [fetchHealth]);

  const dbMode = health?.components?.database || ready?.database || 'offline_file_mode';
  const isPostgres = dbMode === 'connected';
  const aiMode = health?.components?.aiCopilot || 'rule_based_offline';
  const isAgenticAi = aiMode === 'agentic';

  return (
    <div className="cs-page">
      <div className="cs-page-header">
        <div>
          <h1 className="cs-page-title">System Health &amp; Infrastructure</h1>
          <p className="cs-page-subtitle">
            Live backend readiness, persistence mode, AI Copilot provider status, and telemetry engine diagnostics.
          </p>
        </div>
        <Button variant="secondary" onClick={fetchHealth} disabled={loading}>
          <RefreshIcon size={14} /> Refresh Status
        </Button>
      </div>

      {loading ? (
        <div className="cs-grid-kpi">
          <Skeleton height={110} />
          <Skeleton height={110} />
          <Skeleton height={110} />
          <Skeleton height={110} />
        </div>
      ) : error ? (
        <Card><div style={{ color: 'var(--cs-danger)' }}>{error}</div></Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="cs-grid-kpi">
            <Card>
              <div style={{ fontSize: 12, color: 'var(--cs-text-muted)' }}>Persistence Mode</div>
              <div style={{ marginTop: 10 }}>
                <Badge tone={isPostgres ? 'success' : 'warning'}>
                  {isPostgres ? 'PostgreSQL connected' : 'Offline JSON mode'}
                </Badge>
              </div>
            </Card>

            <Card>
              <div style={{ fontSize: 12, color: 'var(--cs-text-muted)' }}>AI Copilot Provider</div>
              <div style={{ marginTop: 10 }}>
                <Badge tone={isAgenticAi ? 'success' : 'info'}>
                  {isAgenticAi ? 'Agentic Gemini Active' : 'Rule-based Offline Fallback'}
                </Badge>
              </div>
            </Card>

            <Card>
              <div style={{ fontSize: 12, color: 'var(--cs-text-muted)' }}>API &amp; WebSocket</div>
              <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Badge tone={health?.status === 'ok' ? 'success' : 'danger'}>API: {health?.status || 'unknown'}</Badge>
                <Badge tone="info">WS: {health?.websocket || 'enabled'}</Badge>
              </div>
            </Card>

            <Card>
              <div style={{ fontSize: 12, color: 'var(--cs-text-muted)' }}>Process Uptime</div>
              <div style={{ fontSize: 24, fontWeight: 800, marginTop: 6 }}>
                {health?.uptime ? `${Math.round(health.uptime)}s` : '—'}
              </div>
            </Card>
          </div>

          <Card
            title="Subsystem Components"
            subtitle={`Last verified: ${health?.timestamp ? new Date(health.timestamp).toLocaleString() : '—'}`}
          >
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
              <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--cs-border)', background: 'var(--cs-bg-subtle)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, marginBottom: 6 }}>
                  <ServerIcon size={15} /> Database Layer
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--cs-text-muted)' }}>
                  Mode: <strong>{isPostgres ? 'PostgreSQL connected' : 'Offline JSON mode'}</strong>
                </div>
              </div>

              <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--cs-border)', background: 'var(--cs-bg-subtle)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, marginBottom: 6 }}>
                  <ShieldIcon size={15} /> Threat Intelligence Feed
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--cs-text-muted)' }}>
                  Status: <strong>{health?.components?.threatIntel || 'live'}</strong> (with static fallback)
                </div>
              </div>

              <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--cs-border)', background: 'var(--cs-bg-subtle)' }}>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>Correlation Engine</div>
                <div style={{ fontSize: 12.5, color: 'var(--cs-text-muted)' }}>
                  Status: <strong>{health?.components?.correlationEngine || 'active'}</strong>
                </div>
              </div>

              <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--cs-border)', background: 'var(--cs-bg-subtle)' }}>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>Realtime Socket Engine</div>
                <div style={{ fontSize: 12.5, color: 'var(--cs-text-muted)' }}>
                  Status: <strong>{health?.components?.realtimeEngine || 'active'}</strong>
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
