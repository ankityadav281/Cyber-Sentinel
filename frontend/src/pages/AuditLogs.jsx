import { useState, useEffect, useCallback, useMemo } from 'react';
import client from '../api/client';
import {
  Button,
  Card,
  Badge,
  Table,
  Skeleton,
  useToast,
  DownloadIcon,
  RefreshIcon,
} from '../components/ui';

function escapeCsvCell(val) {
  const s = String(val ?? '').replace(/"/g, '""');
  return `"${s}"`;
}

export default function AuditLogs() {
  const { toast } = useToast();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [actionFilter, setActionFilter] = useState('ALL');
  const [actorFilter, setActorFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ limit: '500' });
      if (actionFilter && actionFilter !== 'ALL') params.set('action', actionFilter);
      if (actorFilter.trim()) params.set('actor', actorFilter.trim());
      if (fromDate) params.set('from', new Date(fromDate).toISOString());
      if (toDate) {
        const end = new Date(toDate);
        end.setHours(23, 59, 59, 999);
        params.set('to', end.toISOString());
      }
      const { data } = await client.get(`/audit-logs?${params.toString()}`);
      setLogs(data.logs || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  }, [actionFilter, actorFilter, fromDate, toDate]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const distinctActions = useMemo(() => {
    const set = new Set(logs.map((l) => l.action).filter(Boolean));
    return ['ALL', ...Array.from(set).sort()];
  }, [logs]);

  function exportCsv() {
    if (logs.length === 0) {
      toast('No audit logs to export', 'warning');
      return;
    }
    const headers = ['ID', 'Timestamp', 'Action', 'Actor', 'Role', 'Target', 'Result', 'Source IP'];
    const rows = logs.map((l) => [
      l.id,
      l.timestamp,
      l.action,
      l.actor,
      l.actorRole,
      l.target,
      l.result,
      l.sourceIp,
    ]);
    const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cyber-sentinel-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast(`Exported ${logs.length} audit log records`, 'success');
  }

  return (
    <div className="cs-page">
      <div className="cs-page-header">
        <div>
          <h1 className="cs-page-title">Immutable Security Audit Trail</h1>
          <p className="cs-page-subtitle">
            Filterable record of operator logins, containment decisions, device lifecycle events, and administrative mutations.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Button variant="secondary" onClick={fetchLogs} disabled={loading}>
            <RefreshIcon size={14} /> Refresh
          </Button>
          <Button variant="primary" onClick={exportCsv} disabled={logs.length === 0}>
            <DownloadIcon size={14} /> Export CSV
          </Button>
        </div>
      </div>

      <div className="cs-sticky-filters">
        <select
          className="cs-select"
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          aria-label="Filter by action"
        >
          {distinctActions.map((act) => (
            <option key={act} value={act}>{act === 'ALL' ? 'All Actions' : act}</option>
          ))}
        </select>

        <input
          type="text"
          className="cs-input"
          value={actorFilter}
          onChange={(e) => setActorFilter(e.target.value)}
          placeholder="Filter by actor email or ID..."
          aria-label="Filter by actor"
          style={{ flex: 1, minWidth: 180 }}
        />

        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--cs-text-muted)' }}>
          From
          <input type="date" className="cs-input" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--cs-text-muted)' }}>
          To
          <input type="date" className="cs-input" value={toDate} onChange={(e) => setToDate(e.target.value)} />
        </label>

        {(actionFilter !== 'ALL' || actorFilter || fromDate || toDate) && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => { setActionFilter('ALL'); setActorFilter(''); setFromDate(''); setToDate(''); }}
          >
            Clear Filters
          </Button>
        )}
      </div>

      <Card noPadding>
        {loading ? (
          <div style={{ padding: 20 }}><Skeleton lines={6} height={20} /></div>
        ) : error ? (
          <div style={{ padding: 24, color: 'var(--cs-danger)' }}>{error}</div>
        ) : (
          <Table
            rowKey="id"
            pageSize={15}
            data={logs}
            emptyTitle="No Matching Audit Logs"
            emptyDescription="Adjust your action, actor, or date filters to inspect historical audit records."
            columns={[
              {
                key: 'timestamp',
                label: 'Timestamp',
                sortable: true,
                render: (l) => <span style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{new Date(l.timestamp).toLocaleString()}</span>,
              },
              {
                key: 'action',
                label: 'Action',
                sortable: true,
                render: (l) => (
                  <Badge tone={String(l.action || '').includes('FAIL') || l.result === 'FAILURE' ? 'danger' : 'info'}>
                    {l.action}
                  </Badge>
                ),
              },
              {
                key: 'actor',
                label: 'Actor',
                sortable: true,
                render: (l) => (
                  <div>
                    <div style={{ fontWeight: 600 }}>{l.actor}</div>
                    <div style={{ fontSize: 11, color: 'var(--cs-text-muted)' }}>{l.actorRole}</div>
                  </div>
                ),
              },
              { key: 'target', label: 'Target', render: (l) => <code style={{ fontSize: 12 }}>{l.target}</code> },
              { key: 'sourceIp', label: 'Source IP', render: (l) => <code style={{ fontSize: 12 }}>{l.sourceIp}</code> },
              {
                key: 'result',
                label: 'Result',
                render: (l) => <Badge tone={l.result === 'FAILURE' || l.result === 'CRITICAL' ? 'danger' : 'success'}>{l.result || 'SUCCESS'}</Badge>,
              },
            ]}
          />
        )}
      </Card>
    </div>
  );
}
