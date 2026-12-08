import { useState, useEffect, useCallback, useMemo } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';
import { PERMISSIONS, hasPermission } from '../utils/permissions';
import {
  Button,
  Card,
  Badge,
  SeverityBadge,
  Tabs,
  Table,
  Skeleton,
  useToast,
  RefreshIcon,
} from '../components/ui';

export default function Detections() {
  const { user } = useAuth();
  const { toast } = useToast();
  const canToggleRules = hasPermission(user?.role, PERMISSIONS.RULES_WRITE);

  const [tab, setTab] = useState('rules');
  const [rules, setRules] = useState([]);
  const [detections, setDetections] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState(null);
  const [severityFilter, setSeverityFilter] = useState('ALL');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [rulesRes, detRes, anaRes] = await Promise.allSettled([
        client.get('/events/rules'),
        client.get('/events/detections?limit=100'),
        client.get('/events/analytics'),
      ]);
      if (rulesRes.status === 'fulfilled') setRules(rulesRes.value.data?.rules || []);
      if (detRes.status === 'fulfilled') setDetections(detRes.value.data?.detections || []);
      if (anaRes.status === 'fulfilled') setAnalytics(anaRes.value.data || null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  async function handleToggleRule(rule) {
    setTogglingId(rule.id);
    try {
      const { data } = await client.patch(`/events/rules/${rule.id}`, { enabled: !rule.enabled });
      setRules((prev) => prev.map((r) => (r.id === rule.id ? { ...r, enabled: data.rule.enabled } : r)));
      toast(`Rule ${rule.id} ${data.rule.enabled ? 'enabled' : 'disabled'}`, 'success');
    } catch (err) {
      toast(err.response?.data?.error || 'Failed to update detection rule', 'error');
    } finally {
      setTogglingId(null);
    }
  }

  const filteredRules = useMemo(() => {
    if (severityFilter === 'ALL') return rules;
    return rules.filter((r) => r.severity === severityFilter);
  }, [rules, severityFilter]);

  const severityChartData = useMemo(() => {
    const bySev = analytics?.bySeverity || {};
    return ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((sev) => ({
      name: sev,
      count: bySev[sev] || 0,
    }));
  }, [analytics]);

  const mitreChartData = useMemo(() => {
    const byMitre = analytics?.byMitre || {};
    return Object.entries(byMitre)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([technique, count]) => ({ name: technique, count }));
  }, [analytics]);

  return (
    <div className="cs-page">
      <div className="cs-page-header">
        <div>
          <h1 className="cs-page-title">Detection Rules &amp; Event Analytics</h1>
          <p className="cs-page-subtitle">
            Manage SIEM correlation rules, inspect live detections, and view MITRE ATT&amp;CK coverage.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <Tabs
            activeTab={tab}
            onChange={setTab}
            tabs={[
              { id: 'rules', label: 'Detection Rules', count: rules.length },
              { id: 'detections', label: 'Recent Detections', count: detections.length },
              { id: 'analytics', label: 'Analytics' },
            ]}
          />
          <Button variant="secondary" onClick={fetchData} disabled={loading}>
            <RefreshIcon size={14} /> Refresh
          </Button>
        </div>
      </div>

      {/* Analytics KPI Summary */}
      <div className="cs-grid-kpi" style={{ marginBottom: 20 }}>
        <Card><div style={{ fontSize: 12, color: 'var(--cs-text-muted)' }}>Active Rules</div><div style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>{rules.filter((r) => r.enabled).length} / {rules.length}</div></Card>
        <Card><div style={{ fontSize: 12, color: 'var(--cs-text-muted)' }}>Total Detections</div><div style={{ fontSize: 26, fontWeight: 800, marginTop: 4, color: 'var(--cs-warning)' }}>{analytics?.totalDetections ?? detections.length}</div></Card>
        <Card><div style={{ fontSize: 12, color: 'var(--cs-text-muted)' }}>Buffered Events</div><div style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>{analytics?.totalEventsBuffered ?? 0}</div></Card>
        <Card><div style={{ fontSize: 12, color: 'var(--cs-text-muted)' }}>Ingestion Rate</div><div style={{ fontSize: 26, fontWeight: 800, marginTop: 4, color: 'var(--cs-primary)' }}>{analytics?.ingestionRateEventsPerSec ?? 0} /s</div></Card>
      </div>

      {tab === 'rules' && (
        <>
          <div className="cs-sticky-filters">
            <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--cs-text-muted)' }}>Severity:</span>
            <select
              className="cs-select"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              aria-label="Filter rules by severity"
            >
              <option value="ALL">All Severities</option>
              <option value="CRITICAL">CRITICAL</option>
              <option value="HIGH">HIGH</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="LOW">LOW</option>
            </select>
          </div>
          <Card noPadding>
            {loading ? (
              <div style={{ padding: 20 }}><Skeleton lines={5} /></div>
            ) : (
              <Table
                rowKey="id"
                data={filteredRules}
                emptyTitle="No Detection Rules Found"
                columns={[
                  {
                    key: 'id',
                    label: 'Rule',
                    sortable: true,
                    render: (r) => (
                      <div>
                        <code style={{ fontSize: 11.5, color: 'var(--cs-primary)' }}>{r.id}</code>
                        <div style={{ fontWeight: 700, marginTop: 2 }}>{r.name}</div>
                        <div style={{ fontSize: 12, color: 'var(--cs-text-muted)' }}>{r.description}</div>
                      </div>
                    ),
                  },
                  { key: 'type', label: 'Type', sortable: true, render: (r) => <Badge>{r.type}</Badge> },
                  { key: 'severity', label: 'Severity', sortable: true, render: (r) => <SeverityBadge severity={r.severity} /> },
                  {
                    key: 'mitreTechniques',
                    label: 'MITRE ATT&CK',
                    render: (r) => (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {(r.mitreTechniques || []).map((t) => (
                          <Badge key={t.id || t} tone="info">{t.id || t}</Badge>
                        ))}
                      </div>
                    ),
                  },
                  {
                    key: 'enabled',
                    label: 'Status',
                    render: (r) => canToggleRules ? (
                      <Button
                        size="sm"
                        variant={r.enabled ? 'success' : 'secondary'}
                        loading={togglingId === r.id}
                        onClick={() => handleToggleRule(r)}
                      >
                        {r.enabled ? 'Enabled' : 'Disabled'}
                      </Button>
                    ) : (
                      <Badge tone={r.enabled ? 'success' : 'neutral'}>{r.enabled ? 'Enabled' : 'Disabled'}</Badge>
                    ),
                  },
                ]}
              />
            )}
          </Card>
        </>
      )}

      {tab === 'detections' && (
        <Card title="Recent Rule Detections" noPadding>
          {loading ? (
            <div style={{ padding: 20 }}><Skeleton lines={5} /></div>
          ) : (
            <Table
              rowKey={(d) => d.id || `${d.rule_id}-${d.created_at}-${Math.random()}`}
              data={detections}
              emptyTitle="No Detections Triggered Yet"
              emptyDescription="Detections appear automatically when ingested telemetry matches active SIEM rules."
              columns={[
                { key: 'title', label: 'Detection', sortable: true },
                { key: 'severity', label: 'Severity', sortable: true, render: (d) => <SeverityBadge severity={d.severity} /> },
                { key: 'rule_id', label: 'Rule ID', render: (d) => <code style={{ fontSize: 11.5 }}>{d.rule_id || '—'}</code> },
                { key: 'source_ip', label: 'Source IP', render: (d) => <code style={{ fontSize: 12 }}>{d.source_ip || d.sourceIp || '—'}</code> },
                { key: 'created_at', label: 'Timestamp', sortable: true, render: (d) => d.created_at ? new Date(d.created_at).toLocaleString() : '—' },
              ]}
            />
          )}
        </Card>
      )}

      {tab === 'analytics' && (
        <div className="cs-grid-2">
          <Card title="Detections by Severity">
            <div style={{ height: 260, width: '100%' }}>
              <ResponsiveContainer width="100%" height={260} minWidth={0}>
                <BarChart data={severityChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                  <XAxis dataKey="name" stroke="var(--cs-text-muted)" fontSize={12} />
                  <YAxis stroke="var(--cs-text-muted)" fontSize={12} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#38bdf8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card title="Detections by MITRE Technique">
            {mitreChartData.length === 0 ? (
              <div style={{ padding: 36, textAlign: 'center', color: 'var(--cs-text-muted)', fontSize: 13 }}>
                No MITRE technique hits recorded in the current buffer yet.
              </div>
            ) : (
              <div style={{ height: 260, width: '100%' }}>
                <ResponsiveContainer width="100%" height={260} minWidth={0}>
                  <BarChart data={mitreChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                    <XAxis dataKey="name" stroke="var(--cs-text-muted)" fontSize={11} />
                    <YAxis stroke="var(--cs-text-muted)" fontSize={12} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#a855f7" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
