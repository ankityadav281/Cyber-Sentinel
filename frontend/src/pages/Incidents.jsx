import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';
import { PERMISSIONS, hasPermission } from '../utils/permissions';
import {
  Button,
  Card,
  Badge,
  SeverityBadge,
  Stepper,
  Modal,
  ConfirmDialog,
  Skeleton,
  EmptyState,
  useToast,
  PlusIcon,
  RefreshIcon,
  ShieldIcon,
  CheckCircleIcon,
  XCircleIcon,
  XIcon,
} from '../components/ui';

const LIFECYCLE_STEPS = [
  { id: 'NEW', label: 'New' },
  { id: 'TRIAGED', label: 'Triaged' },
  { id: 'INVESTIGATING', label: 'Investigating' },
  { id: 'CONTAINMENT', label: 'Containment' },
  { id: 'ERADICATION', label: 'Eradication' },
  { id: 'RECOVERY', label: 'Recovery' },
  { id: 'RESOLVED', label: 'Resolved' },
  { id: 'CLOSED', label: 'Closed' },
];

const ALLOWED_TRANSITIONS = {
  NEW: ['TRIAGED', 'CLOSED'],
  TRIAGED: ['INVESTIGATING', 'CLOSED'],
  INVESTIGATING: ['CONTAINMENT', 'TRIAGED', 'CLOSED'],
  CONTAINMENT: ['ERADICATION', 'INVESTIGATING'],
  ERADICATION: ['RECOVERY', 'CONTAINMENT', 'INVESTIGATING'],
  RECOVERY: ['RESOLVED', 'INVESTIGATING'],
  RESOLVED: ['CLOSED', 'INVESTIGATING'],
  CLOSED: ['INVESTIGATING'],
};

const TIMELINE_EVENT_TYPES = [
  'ALL',
  'TELEMETRY_INGESTED',
  'DETECTION_ALERT',
  'INCIDENT_CREATED',
  'STATUS_CHANGED',
  'NOTE_ADDED',
  'RESPONSE_ACTION_EXECUTED',
  'INCIDENT_RESOLVED',
  'INCIDENT_CLOSED',
];

export default function Incidents() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const canWrite = hasPermission(user?.role, PERMISSIONS.INCIDENTS_WRITE);
  const canStatus = hasPermission(user?.role, PERMISSIONS.INCIDENTS_STATUS);
  const canNote = hasPermission(user?.role, PERMISSIONS.INCIDENTS_NOTE);
  const canContain = hasPermission(user?.role, PERMISSIONS.THREATS_WRITE);
  const isProd = import.meta.env.PROD;

  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [newNote, setNewNote] = useState('');

  // Timeline state (paginated + filtered + verified)
  const [timelineEvents, setTimelineEvents] = useState([]);
  const [timelinePage, setTimelinePage] = useState(1);
  const [timelineTotalPages, setTimelineTotalPages] = useState(1);
  const [timelineTypeFilter, setTimelineTypeFilter] = useState('ALL');
  const [timelineLoading, setTimelineLoading] = useState(false);
  const [verifyResult, setVerifyResult] = useState(null);
  const [verifying, setVerifying] = useState(false);

  // Modals & Confirms
  const [containIpTarget, setContainIpTarget] = useState(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [newForm, setNewForm] = useState({
    title: '',
    severity: 'HIGH',
    category: 'THREAT_DETECTION',
    description: '',
    sourceIp: '',
  });

  useEffect(() => {
    if (searchParams.get('new') === '1' && canWrite) {
      setNewOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, canWrite]);

  const fetchIncidents = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const { data } = await client.get('/incidents');
      const list = data.incidents || [];
      setIncidents(list);
      setSelectedIncident((prev) => {
        if (!prev) return null;
        return list.find((i) => i.id === prev.id) || prev;
      });
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load incidents');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchIncidents();
  }, [fetchIncidents]);

  const fetchTimeline = useCallback(async (incidentId, page = 1, eventType = 'ALL') => {
    if (!incidentId) return;
    setTimelineLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '8',
        order: 'desc',
      });
      if (eventType && eventType !== 'ALL') params.set('eventType', eventType);
      const { data } = await client.get(`/incidents/${incidentId}/timeline?${params.toString()}`);
      setTimelineEvents(data.events || []);
      setTimelinePage(data.page || 1);
      setTimelineTotalPages(data.totalPages || 1);
    } catch (_) {
      setTimelineEvents([]);
    } finally {
      setTimelineLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedIncident?.id) {
      setTimelineEvents([]);
      setVerifyResult(null);
      return;
    }
    setVerifyResult(null);
    fetchTimeline(selectedIncident.id, 1, timelineTypeFilter);
  }, [selectedIncident?.id, timelineTypeFilter, fetchTimeline]);

  async function handleVerifyIntegrity() {
    if (!selectedIncident?.id) return;
    setVerifying(true);
    try {
      const { data } = await client.get(`/incidents/${selectedIncident.id}/timeline/verify`);
      setVerifyResult(data);
      toast(
        data.valid
          ? `SHA-256 hash chain verified (${data.count} events)`
          : 'Hash chain tamper detected!',
        data.valid ? 'success' : 'error'
      );
    } catch (err) {
      toast(err.response?.data?.error || 'Integrity verification failed', 'error');
    } finally {
      setVerifying(false);
    }
  }

  async function handleStatusChange(incidentId, newStatus) {
    setActionLoading(true);
    try {
      await client.patch(`/incidents/${incidentId}/status`, {
        status: newStatus,
        note: `Status transitioned to ${newStatus} by ${user?.name || user?.email}`,
      });
      toast(`Incident ${incidentId} moved to ${newStatus}`, 'success');
      await fetchIncidents();
      await fetchTimeline(incidentId, 1, timelineTypeFilter);
    } catch (err) {
      toast(err.response?.data?.error || 'Failed to transition incident status', 'error');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleAddNote(e) {
    e.preventDefault();
    if (!newNote.trim() || !selectedIncident) return;
    setActionLoading(true);
    try {
      await client.post(`/incidents/${selectedIncident.id}/notes`, { note: newNote.trim() });
      setNewNote('');
      toast('Analyst note appended to immutable timeline', 'success');
      await fetchIncidents();
      await fetchTimeline(selectedIncident.id, 1, timelineTypeFilter);
    } catch (err) {
      toast(err.response?.data?.error || 'Failed to add note', 'error');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleContainIpConfirm() {
    if (!containIpTarget) return;
    setActionLoading(true);
    try {
      await client.post('/threats/block-ip', {
        ip: containIpTarget,
        reason: `Contained from Incident ${selectedIncident?.id || 'Investigation'}`,
      });
      toast(`IP ${containIpTarget} blocked in firewall perimeter`, 'success');
      setContainIpTarget(null);
      await fetchIncidents();
    } catch (err) {
      toast(err.response?.data?.error || 'Failed to block IP', 'error');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleResetIncidentsConfirm() {
    setActionLoading(true);
    try {
      await client.post('/incidents/reset');
      setSelectedIncident(null);
      setResetConfirmOpen(false);
      toast('Test incidents and blocks cleared', 'success');
      fetchIncidents();
    } catch (err) {
      toast(err.response?.data?.error || 'Failed to reset incidents', 'error');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCreateIncident(e) {
    e.preventDefault();
    if (!newForm.title.trim()) return;
    setActionLoading(true);
    try {
      const payload = {
        title: newForm.title.trim(),
        severity: newForm.severity,
        category: newForm.category,
        description: newForm.description.trim(),
      };
      if (newForm.sourceIp.trim()) {
        payload.relatedIps = [newForm.sourceIp.trim()];
      }
      const { data } = await client.post('/incidents', payload);
      setNewOpen(false);
      setNewForm({ title: '', severity: 'HIGH', category: 'THREAT_DETECTION', description: '', sourceIp: '' });
      toast(`Incident ${data.incident?.id || ''} created`, 'success');
      await fetchIncidents();
      if (data.incident) setSelectedIncident(data.incident);
    } catch (err) {
      toast(err.response?.data?.error || 'Failed to create incident', 'error');
    } finally {
      setActionLoading(false);
    }
  }

  const filteredIncidents = useMemo(() => {
    return incidents.filter((i) => {
      if (statusFilter !== 'ALL' && i.status !== statusFilter) return false;
      if (severityFilter !== 'ALL' && i.severity !== severityFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchTitle = i.title?.toLowerCase().includes(q);
        const matchId = i.id?.toLowerCase().includes(q);
        const matchIp = i.relatedIps?.some((ip) => ip.includes(q));
        if (!matchTitle && !matchId && !matchIp) return false;
      }
      return true;
    });
  }, [incidents, statusFilter, severityFilter, searchQuery]);

  const currentStatusNormalized = selectedIncident?.status === 'CONTAINED' ? 'CONTAINMENT' : selectedIncident?.status;
  const allowedNext = ALLOWED_TRANSITIONS[currentStatusNormalized] || [];

  return (
    <div className="cs-page">
      <div className="cs-page-header">
        <div>
          <h1 className="cs-page-title">Incident Response &amp; Forensics</h1>
          <p className="cs-page-subtitle">
            NIST SP 800-61 8-stage lifecycle with SHA-256 hash-chained evidence timelines and MITRE ATT&amp;CK correlation.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Button variant="secondary" onClick={fetchIncidents} disabled={loading}>
            <RefreshIcon size={14} /> Refresh
          </Button>
          {!isProd && canWrite && (
            <Button variant="danger" onClick={() => setResetConfirmOpen(true)}>
              Purge Test Incidents
            </Button>
          )}
          {canWrite && (
            <Button variant="primary" onClick={() => setNewOpen(true)}>
              <PlusIcon size={15} /> New Incident
            </Button>
          )}
        </div>
      </div>

      <div className="cs-sticky-filters">
        <input
          type="text"
          className="cs-input"
          placeholder="Search incident ID, title, or IP..."
          aria-label="Search incidents"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{ flex: 1, minWidth: 200 }}
        />
        <select className="cs-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
          <option value="ALL">All Statuses</option>
          {LIFECYCLE_STEPS.map((s) => (
            <option key={s.id} value={s.id}>{s.id}</option>
          ))}
        </select>
        <select className="cs-select" value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)} aria-label="Filter by severity">
          <option value="ALL">All Severities</option>
          <option value="CRITICAL">CRITICAL</option>
          <option value="HIGH">HIGH</option>
          <option value="MEDIUM">MEDIUM</option>
          <option value="LOW">LOW</option>
        </select>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: selectedIncident ? 'minmax(0, 1fr) minmax(340px, 520px)' : '1fr', gap: 20 }}>
        <Card title={`Active Incidents (${filteredIncidents.length})`} noPadding>
          {loading ? (
            <div style={{ padding: 20 }}><Skeleton lines={5} height={24} /></div>
          ) : error ? (
            <div style={{ padding: 24, color: 'var(--cs-danger)' }}>{error}</div>
          ) : filteredIncidents.length === 0 ? (
            <EmptyState
              icon={<ShieldIcon size={22} />}
              title="No Incidents Match Criteria"
              description="Your active filter shows zero incidents. Clear filters or create a manual investigation."
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {filteredIncidents.map((inc) => {
                const isSelected = selectedIncident?.id === inc.id;
                return (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => setSelectedIncident(inc)}
                    style={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12,
                      padding: '14px 18px', border: 'none', borderBottom: '1px solid var(--cs-border)',
                      background: isSelected ? 'var(--cs-primary-soft)' : 'transparent',
                      textAlign: 'left', cursor: 'pointer', width: '100%', color: 'var(--cs-text)',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <SeverityBadge severity={inc.severity} />
                        <code style={{ fontSize: 12, color: 'var(--cs-primary)', fontWeight: 700 }}>{inc.id}</code>
                        <strong style={{ fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis' }}>{inc.title}</strong>
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--cs-text-muted)', marginTop: 4, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                        <span>{inc.category}</span>
                        <span>IPs: {inc.relatedIps?.join(', ') || 'N/A'}</span>
                        <span>{new Date(inc.createdAt).toLocaleString()}</span>
                      </div>
                    </div>
                    <Badge tone={inc.status === 'CLOSED' || inc.status === 'RESOLVED' ? 'success' : 'warning'}>
                      {inc.status}
                    </Badge>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        {selectedIncident && (
          <Card
            title={selectedIncident.title}
            subtitle={`Inspector · ${selectedIncident.id} · Assignee: ${selectedIncident.assignee || 'Unassigned'}`}
            actions={
              <button
                type="button"
                className="cs-btn cs-btn-ghost cs-btn-sm"
                aria-label="Close incident inspector"
                onClick={() => setSelectedIncident(null)}
              >
                <XIcon size={15} />
              </button>
            }
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {/* Visual 8-state Lifecycle Stepper */}
              <div>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--cs-text-muted)', marginBottom: 8 }}>
                  NIST LIFECYCLE STAGE (VALID NEXT TRANSITIONS HIGHLIGHTED)
                </div>
                <Stepper
                  steps={LIFECYCLE_STEPS}
                  currentStepId={currentStatusNormalized}
                  allowedNextIds={canStatus ? allowedNext : []}
                  disabled={actionLoading}
                  onStepClick={(nextId) => handleStatusChange(selectedIncident.id, nextId)}
                />
              </div>

              {selectedIncident.description && (
                <div style={{ fontSize: 13, color: 'var(--cs-text-muted)', lineHeight: 1.5 }}>
                  {selectedIncident.description}
                </div>
              )}

              {selectedIncident.relatedIps?.length > 0 && canContain && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {selectedIncident.relatedIps.map((ip) => (
                    <Button key={ip} size="sm" variant="danger" onClick={() => setContainIpTarget(ip)}>
                      Block &amp; Contain {ip}
                    </Button>
                  ))}
                </div>
              )}

              {/* Timeline with Integrity Verification, Filter, and Pagination */}
              <div style={{ paddingTop: 12, borderTop: '1px solid var(--cs-border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                  <div style={{ fontSize: 12, fontWeight: 700 }}>FORENSIC TIMELINE</div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    {verifyResult && (
                      <Badge tone={verifyResult.valid ? 'success' : 'danger'}>
                        {verifyResult.valid ? <CheckCircleIcon size={12} /> : <XCircleIcon size={12} />}
                        <span>{verifyResult.valid ? `VALID (${verifyResult.count})` : 'TAMPERED'}</span>
                      </Badge>
                    )}
                    <Button size="sm" variant="secondary" loading={verifying} onClick={handleVerifyIntegrity}>
                      Verify Integrity
                    </Button>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <select
                    className="cs-select"
                    value={timelineTypeFilter}
                    onChange={(e) => setTimelineTypeFilter(e.target.value)}
                    aria-label="Filter timeline event type"
                    style={{ fontSize: 12, padding: '5px 8px' }}
                  >
                    {TIMELINE_EVENT_TYPES.map((t) => (
                      <option key={t} value={t}>{t === 'ALL' ? 'All Event Types' : t}</option>
                    ))}
                  </select>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 11.5, color: 'var(--cs-text-muted)' }}>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={timelinePage <= 1 || timelineLoading}
                      onClick={() => fetchTimeline(selectedIncident.id, timelinePage - 1, timelineTypeFilter)}
                    >
                      Prev
                    </Button>
                    <span>{timelinePage}/{timelineTotalPages}</span>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={timelinePage >= timelineTotalPages || timelineLoading}
                      onClick={() => fetchTimeline(selectedIncident.id, timelinePage + 1, timelineTypeFilter)}
                    >
                      Next
                    </Button>
                  </div>
                </div>

                {timelineLoading ? (
                  <Skeleton lines={3} />
                ) : timelineEvents.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: 'var(--cs-text-muted)', padding: '12px 0' }}>
                    No timeline events match the selected filter.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 280, overflowY: 'auto' }}>
                    {timelineEvents.map((tl, idx) => (
                      <div
                        key={tl.id || idx}
                        style={{
                          fontSize: 12, padding: '8px 10px', borderRadius: 6,
                          borderLeft: '3px solid var(--cs-primary)', background: 'var(--cs-bg-subtle)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                          <strong style={{ color: 'var(--cs-primary)' }}>
                            #{tl.sequence || idx + 1} {tl.eventType || tl.action}
                          </strong>
                          <span style={{ fontSize: 11, color: 'var(--cs-text-muted)' }}>
                            {new Date(tl.timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                        <div style={{ marginTop: 3 }}>{tl.description || tl.note}</div>
                        <div style={{ fontSize: 11, color: 'var(--cs-text-muted)', marginTop: 4, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                          <span>Actor: {tl.actor || 'SYSTEM'}</span>
                          {tl.hash && <span>Hash: <code>{tl.hash.slice(0, 10)}…</code></span>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {canNote && (
                <form onSubmit={handleAddNote} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <textarea
                    rows={2}
                    className="cs-textarea"
                    placeholder="Append analyst note to SHA-256 timeline..."
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                  />
                  <Button type="submit" variant="primary" disabled={actionLoading || !newNote.trim()}>
                    Append Note
                  </Button>
                </form>
              )}
            </div>
          </Card>
        )}
      </div>

      {/* New Incident Modal */}
      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="Create Manual Security Incident">
        <form onSubmit={handleCreateIncident} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, fontWeight: 600 }}>
            Incident Title *
            <input
              type="text"
              required
              className="cs-input"
              value={newForm.title}
              onChange={(e) => setNewForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Suspicious outbound C2 traffic on bastion host"
            />
          </label>
          <div className="cs-grid-2">
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, fontWeight: 600 }}>
              Severity
              <select className="cs-select" value={newForm.severity} onChange={(e) => setNewForm((f) => ({ ...f, severity: e.target.value }))}>
                <option value="CRITICAL">CRITICAL</option>
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="LOW">LOW</option>
              </select>
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, fontWeight: 600 }}>
              Source / Target IP (optional)
              <input
                type="text"
                className="cs-input"
                value={newForm.sourceIp}
                onChange={(e) => setNewForm((f) => ({ ...f, sourceIp: e.target.value }))}
                placeholder="198.51.100.77"
              />
            </label>
          </div>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, fontWeight: 600 }}>
            Description
            <textarea
              rows={3}
              className="cs-textarea"
              value={newForm.description}
              onChange={(e) => setNewForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Initial triage observations..."
            />
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" onClick={() => setNewOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" loading={actionLoading}>Create Incident</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(containIpTarget)}
        onClose={() => setContainIpTarget(null)}
        onConfirm={handleContainIpConfirm}
        loading={actionLoading}
        title="Block & Contain IP Address"
        message={`Add ${containIpTarget} to the perimeter firewall blocklist?`}
        confirmLabel="Block IP"
      />

      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={handleResetIncidentsConfirm}
        loading={actionLoading}
        title="Purge Test Incidents"
        message="Clear all local incident records, temporary firewall blocks, and scans? This cannot be undone."
        confirmLabel="Purge All"
      />
    </div>
  );
}
