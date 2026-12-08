import { useState, useEffect, useCallback, useMemo } from 'react';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';
import { PERMISSIONS, hasPermission } from '../utils/permissions';
import {
  Button,
  Card,
  Badge,
  Modal,
  ConfirmDialog,
  Table,
  Skeleton,
  CopyButton,
  useToast,
  PlusIcon,
  RefreshIcon,
  ServerIcon,
  KeyIcon,
  TrashIcon,
  AlertTriangleIcon,
} from '../components/ui';

const STATUS_TONE = {
  ACTIVE: 'success',
  PENDING: 'warning',
  QUARANTINED: 'danger',
  REVOKED: 'neutral',
  DECOMMISSIONED: 'neutral',
};

function formatLastSeen(ts) {
  if (!ts) return 'Never';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(ts).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(ts).toLocaleDateString();
}

export default function DeviceFleet() {
  const { user } = useAuth();
  const { toast } = useToast();

  const canWrite = hasPermission(user?.role, PERMISSIONS.DEVICES_WRITE);
  const canDelete = hasPermission(user?.role, PERMISSIONS.DEVICES_DELETE);

  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Enroll modal state
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [enrollForm, setEnrollForm] = useState({ name: '', hostname: '', platform: 'Linux', agentVersion: '2.4.0' });
  const [enrollError, setEnrollError] = useState('');
  const [enrolling, setEnrolling] = useState(false);

  // One-time secret reveal modal
  const [issuedSecretModal, setIssuedSecretModal] = useState(null);

  // Revoke confirm modal
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [revokeReason, setRevokeReason] = useState('Decommissioned by operator');
  const [actionBusy, setActionBusy] = useState(false);

  const fetchDevices = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const { data } = await client.get('/devices');
      setDevices(data.devices || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load enrolled devices');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDevices();
  }, [fetchDevices]);

  const filteredDevices = useMemo(() => {
    return devices.filter((d) => {
      if (statusFilter !== 'ALL' && d.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          (d.id || '').toLowerCase().includes(q) ||
          (d.hostname || '').toLowerCase().includes(q) ||
          (d.name || '').toLowerCase().includes(q) ||
          (d.platform || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [devices, statusFilter, search]);

  async function handleEnrollSubmit(e) {
    e.preventDefault();
    setEnrollError('');
    if (!enrollForm.hostname.trim()) {
      setEnrollError('Hostname is required.');
      return;
    }
    setEnrolling(true);
    try {
      const { data } = await client.post('/devices/enroll', enrollForm);
      setEnrollOpen(false);
      setEnrollForm({ name: '', hostname: '', platform: 'Linux', agentVersion: '2.4.0' });
      setIssuedSecretModal({
        title: 'Endpoint Enrolled — Save Credential Now',
        deviceId: data.device?.id,
        hostname: data.device?.hostname,
        secret: data.deviceSecret,
        keyIdentifier: data.keyIdentifier,
      });
      toast(`Device ${data.device?.hostname} enrolled`, 'success');
      fetchDevices();
    } catch (err) {
      setEnrollError(err.response?.data?.error || 'Enrollment failed.');
    } finally {
      setEnrolling(false);
    }
  }

  async function handleRotate(device) {
    setActionBusy(true);
    try {
      const { data } = await client.post(`/devices/${device.id}/rotate-credential`);
      setIssuedSecretModal({
        title: 'Credential Rotated — Save New Secret',
        deviceId: device.id,
        hostname: device.hostname,
        secret: data.deviceSecret || data.newSecret,
        keyIdentifier: data.keyIdentifier,
      });
      toast(`Rotated secret for ${device.hostname}`, 'success');
      fetchDevices();
    } catch (err) {
      toast(err.response?.data?.error || 'Failed to rotate device credential', 'error');
    } finally {
      setActionBusy(false);
    }
  }

  async function handleRevokeConfirm() {
    if (!revokeTarget) return;
    setActionBusy(true);
    try {
      await client.post(`/devices/${revokeTarget.id}/revoke`, {
        reason: revokeReason.trim() || 'Revoked by SOC operator',
      });
      toast(`Device ${revokeTarget.hostname} revoked`, 'warning');
      setRevokeTarget(null);
      fetchDevices();
    } catch (err) {
      toast(err.response?.data?.error || 'Failed to revoke device', 'error');
    } finally {
      setActionBusy(false);
    }
  }

  const columns = [
    {
      key: 'id',
      label: 'Device ID',
      sortable: true,
      render: (d) => <code style={{ fontFamily: 'var(--cs-font-mono)', fontSize: 12, color: 'var(--cs-primary)' }}>{d.id}</code>,
    },
    {
      key: 'hostname',
      label: 'Endpoint',
      sortable: true,
      render: (d) => (
        <div>
          <div style={{ fontWeight: 700 }}>{d.hostname || d.name}</div>
          <div style={{ fontSize: 11.5, color: 'var(--cs-text-muted)' }}>{d.name} · {d.platform || 'Unknown OS'}</div>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      render: (d) => <Badge tone={STATUS_TONE[d.status] || 'neutral'}>{d.status}</Badge>,
    },
    {
      key: 'agentVersion',
      label: 'Agent',
      sortable: true,
      render: (d) => <span style={{ fontFamily: 'var(--cs-font-mono)', fontSize: 12 }}>v{d.agentVersion || '1.0.0'}</span>,
    },
    {
      key: 'lastSeen',
      label: 'Last Seen',
      sortable: true,
      render: (d) => (
        <span title={d.lastSeen || d.createdAt} style={{ fontSize: 12.5, color: 'var(--cs-text-muted)' }}>
          {formatLastSeen(d.lastSeen || d.createdAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (d) => (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {canWrite && d.status !== 'REVOKED' && (
            <Button size="sm" variant="secondary" disabled={actionBusy} onClick={() => handleRotate(d)}>
              <KeyIcon size={13} />
              <span>Rotate Secret</span>
            </Button>
          )}
          {canDelete && d.status !== 'REVOKED' && (
            <Button size="sm" variant="danger" disabled={actionBusy} onClick={() => setRevokeTarget(d)}>
              <TrashIcon size={13} />
              <span>Revoke</span>
            </Button>
          )}
        </div>
      ),
    },
  ];

  const counts = useMemo(() => ({
    total: devices.length,
    active: devices.filter((d) => d.status === 'ACTIVE').length,
    quarantined: devices.filter((d) => d.status === 'QUARANTINED').length,
    revoked: devices.filter((d) => d.status === 'REVOKED').length,
  }), [devices]);

  return (
    <div className="cs-page">
      <div className="cs-page-header">
        <div>
          <h1 className="cs-page-title">Endpoint Device Fleet</h1>
          <p className="cs-page-subtitle">
            Manage enrolled telemetry agents, rotate HMAC-SHA256 device secrets, and revoke compromised hosts.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Button variant="secondary" onClick={fetchDevices} disabled={loading}>
            <RefreshIcon size={14} />
            <span>Refresh</span>
          </Button>
          {canWrite && (
            <Button variant="primary" onClick={() => setEnrollOpen(true)}>
              <PlusIcon size={15} />
              <span>Enroll Device</span>
            </Button>
          )}
        </div>
      </div>

      {/* KPI Row */}
      <div className="cs-grid-kpi" style={{ marginBottom: 20 }}>
        <Card><div style={{ fontSize: 12, color: 'var(--cs-text-muted)' }}>Total Enrolled</div><div style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>{counts.total}</div></Card>
        <Card><div style={{ fontSize: 12, color: 'var(--cs-text-muted)' }}>Active Sensors</div><div style={{ fontSize: 26, fontWeight: 800, marginTop: 4, color: 'var(--cs-success)' }}>{counts.active}</div></Card>
        <Card><div style={{ fontSize: 12, color: 'var(--cs-text-muted)' }}>Quarantined</div><div style={{ fontSize: 26, fontWeight: 800, marginTop: 4, color: 'var(--cs-danger)' }}>{counts.quarantined}</div></Card>
        <Card><div style={{ fontSize: 12, color: 'var(--cs-text-muted)' }}>Revoked</div><div style={{ fontSize: 26, fontWeight: 800, marginTop: 4, color: 'var(--cs-text-muted)' }}>{counts.revoked}</div></Card>
      </div>

      {/* Sticky Filters */}
      <div className="cs-sticky-filters">
        <input
          type="text"
          className="cs-input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search device ID, hostname, name, or OS..."
          aria-label="Search devices"
          style={{ flex: 1, minWidth: 220 }}
        />
        <select
          className="cs-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by device status"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="PENDING">PENDING</option>
          <option value="QUARANTINED">QUARANTINED</option>
          <option value="REVOKED">REVOKED</option>
        </select>
      </div>

      <Card noPadding>
        {loading ? (
          <div style={{ padding: 20 }}><Skeleton lines={5} height={22} /></div>
        ) : error ? (
          <div style={{ padding: 24, color: 'var(--cs-danger)' }}>{error}</div>
        ) : (
          <Table
            columns={columns}
            data={filteredDevices}
            rowKey="id"
            emptyTitle="No Endpoint Devices Enrolled"
            emptyDescription="Enroll your first telemetry agent to stream HMAC-signed host events into Cyber Sentinel."
            emptyAction={
              canWrite && (
                <Button variant="primary" onClick={() => setEnrollOpen(true)}>
                  <ServerIcon size={14} />
                  <span>Enroll First Device</span>
                </Button>
              )
            }
          />
        )}
      </Card>

      {/* Enroll Device Modal */}
      <Modal
        open={enrollOpen}
        onClose={() => setEnrollOpen(false)}
        title="Enroll Endpoint Telemetry Agent"
        subtitle="Provisions a unique device ID and cryptographic HMAC-SHA256 signing secret."
      >
        <form onSubmit={handleEnrollSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {enrollError && (
            <div style={{ padding: 10, borderRadius: 8, background: 'var(--cs-danger-soft)', color: 'var(--cs-danger)', fontSize: 12.5 }}>
              {enrollError}
            </div>
          )}
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, fontWeight: 600 }}>
            Hostname *
            <input
              type="text"
              className="cs-input"
              required
              value={enrollForm.hostname}
              onChange={(e) => setEnrollForm((f) => ({ ...f, hostname: e.target.value }))}
              placeholder="soc-workstation-01.internal"
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, fontWeight: 600 }}>
            Display Name
            <input
              type="text"
              className="cs-input"
              value={enrollForm.name}
              onChange={(e) => setEnrollForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="SOC Workstation 01"
            />
          </label>
          <div className="cs-grid-2">
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, fontWeight: 600 }}>
              Platform
              <select
                className="cs-select"
                value={enrollForm.platform}
                onChange={(e) => setEnrollForm((f) => ({ ...f, platform: e.target.value }))}
              >
                <option value="Linux">Linux</option>
                <option value="Windows">Windows</option>
                <option value="macOS">macOS</option>
                <option value="Container">Container / Cloud</option>
              </select>
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, fontWeight: 600 }}>
              Agent Version
              <input
                type="text"
                className="cs-input"
                value={enrollForm.agentVersion}
                onChange={(e) => setEnrollForm((f) => ({ ...f, agentVersion: e.target.value }))}
              />
            </label>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
            <Button variant="secondary" onClick={() => setEnrollOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" loading={enrolling}>Generate Device Credential</Button>
          </div>
        </form>
      </Modal>

      {/* One-Time Secret Display Modal */}
      <Modal
        open={Boolean(issuedSecretModal)}
        onClose={() => setIssuedSecretModal(null)}
        title={issuedSecretModal?.title || 'Device Secret'}
        footer={
          <Button variant="primary" onClick={() => setIssuedSecretModal(null)}>
            I Have Saved This Secret
          </Button>
        }
      >
        {issuedSecretModal && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{
              display: 'flex', gap: 10, padding: 12, borderRadius: 8,
              background: 'var(--cs-warning-soft)', color: 'var(--cs-warning)', fontSize: 12.5,
            }}>
              <AlertTriangleIcon size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                <strong>Save this secret now.</strong> Only a SHA-256 hash is stored on the server; this plaintext credential will never be shown again.
              </span>
            </div>
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--cs-text-muted)', marginBottom: 4 }}>Device ID ({issuedSecretModal.hostname})</div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <code style={{ flex: 1, padding: '8px 10px', borderRadius: 6, background: 'var(--cs-bg-subtle)', border: '1px solid var(--cs-border)', fontFamily: 'var(--cs-font-mono)', fontSize: 12.5 }}>
                  {issuedSecretModal.deviceId}
                </code>
                <CopyButton text={issuedSecretModal.deviceId} />
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--cs-text-muted)', marginBottom: 4 }}>HMAC Device Secret (`SENTINEL_DEVICE_SECRET`)</div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <code style={{ flex: 1, padding: '8px 10px', borderRadius: 6, background: 'var(--cs-bg-subtle)', border: '1px solid var(--cs-border)', fontFamily: 'var(--cs-font-mono)', fontSize: 12, wordBreak: 'break-all' }}>
                  {issuedSecretModal.secret}
                </code>
                <CopyButton text={issuedSecretModal.secret} />
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Revoke Confirmation Dialog */}
      <Modal
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        title={`Revoke Device: ${revokeTarget?.hostname || ''}`}
        maxWidth={460}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRevokeTarget(null)}>Cancel</Button>
            <Button variant="danger" loading={actionBusy} onClick={handleRevokeConfirm}>Revoke Device</Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--cs-text-muted)' }}>
            Revoking immediately invalidates all HMAC credentials for <strong>{revokeTarget?.id}</strong> and rejects future telemetry.
          </p>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, fontWeight: 600 }}>
            Revocation Reason
            <input
              type="text"
              className="cs-input"
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
            />
          </label>
        </div>
      </Modal>
    </div>
  );
}
