import { useState, useEffect, useCallback, useMemo } from 'react';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';
import { PERMISSIONS, hasPermission } from '../utils/permissions';
import {
  Button,
  Card,
  Badge,
  Tabs,
  Modal,
  Skeleton,
  EmptyState,
  useToast,
  PlusIcon,
  RefreshIcon,
  ShieldIcon,
  CheckIcon,
  XIcon,
} from '../components/ui';

const TAB_TO_STATUSES = {
  PENDING: ['PENDING'],
  APPROVED: ['APPROVED'],
  EXECUTED: ['EXECUTING', 'SUCCESS', 'FAILED'],
  REJECTED: ['REJECTED'],
};

const STATUS_TONE = {
  PENDING: 'warning',
  APPROVED: 'info',
  EXECUTING: 'info',
  SUCCESS: 'success',
  FAILED: 'danger',
  REJECTED: 'neutral',
  EXPIRED: 'neutral',
};

export default function ResponseActions() {
  const { user } = useAuth();
  const { toast } = useToast();

  const canApprove = hasPermission(user?.role, PERMISSIONS.RESPONSE_APPROVE);
  const canExecute = hasPermission(user?.role, PERMISSIONS.RESPONSE_EXECUTE);

  const [tab, setTab] = useState('PENDING');
  const [actions, setActions] = useState([]);
  const [proposals, setProposals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  // Reject dialog
  const [rejectDialog, setRejectDialog] = useState(null); // { kind: 'action'|'proposal', id }
  const [rejectReason, setRejectReason] = useState('');

  // New response action modal with client-side idempotency key
  const [newOpen, setNewOpen] = useState(false);
  const [newForm, setNewForm] = useState({
    actionType: 'ISOLATE_ENDPOINT',
    incidentId: '',
    deviceId: '',
    ip: '',
    idempotencyKey: '',
  });

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [actRes, propRes] = await Promise.allSettled([
        client.get('/response-actions'),
        client.get('/chatbot/proposals'),
      ]);
      if (actRes.status === 'fulfilled') setActions(actRes.value.data?.actions || []);
      if (propRes.status === 'fulfilled') setProposals(propRes.value.data?.proposals || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  function openNewModal() {
    const idem = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setNewForm({
      actionType: 'ISOLATE_ENDPOINT',
      incidentId: '',
      deviceId: '',
      ip: '',
      idempotencyKey: idem,
    });
    setNewOpen(true);
  }

  async function handleCreateAction(e) {
    e.preventDefault();
    setBusyId('create');
    try {
      const parameters = {};
      if (newForm.deviceId.trim()) parameters.deviceId = newForm.deviceId.trim();
      if (newForm.ip.trim()) parameters.ip = newForm.ip.trim();

      await client.post(
        '/response-actions/request',
        {
          actionType: newForm.actionType,
          incidentId: newForm.incidentId.trim() || undefined,
          deviceId: newForm.deviceId.trim() || undefined,
          parameters,
          idempotencyKey: newForm.idempotencyKey,
        },
        { headers: { 'X-Idempotency-Key': newForm.idempotencyKey } }
      );
      toast('Response action queued for approval', 'success');
      setNewOpen(false);
      fetchAll();
    } catch (err) {
      toast(err.response?.data?.error || 'Failed to queue response action', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleActionApprove(actionId) {
    setBusyId(actionId);
    try {
      await client.post(`/response-actions/${actionId}/approve`);
      toast(`Action ${actionId} approved`, 'success');
      fetchAll();
    } catch (err) {
      toast(err.response?.data?.error || 'Approval failed', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleActionExecute(actionId) {
    setBusyId(actionId);
    try {
      await client.post(`/response-actions/${actionId}/execute`);
      toast(`Action ${actionId} executed`, 'success');
      fetchAll();
    } catch (err) {
      toast(err.response?.data?.error || 'Execution failed', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleProposalApprove(proposalId) {
    setBusyId(proposalId);
    try {
      await client.post(`/chatbot/proposals/${proposalId}/approve`);
      toast(`AI proposal ${proposalId} approved`, 'success');
      fetchAll();
    } catch (err) {
      toast(err.response?.data?.error || 'Proposal approval failed', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRejectSubmit(e) {
    e.preventDefault();
    if (!rejectDialog) return;
    setBusyId(rejectDialog.id);
    try {
      const url = rejectDialog.kind === 'proposal'
        ? `/chatbot/proposals/${rejectDialog.id}/reject`
        : `/response-actions/${rejectDialog.id}/reject`;
      await client.post(url, { reason: rejectReason.trim() || 'Rejected by SOC operator' });
      toast(`Rejected ${rejectDialog.id}`, 'warning');
      setRejectDialog(null);
      setRejectReason('');
      fetchAll();
    } catch (err) {
      toast(err.response?.data?.error || 'Rejection failed', 'error');
    } finally {
      setBusyId(null);
    }
  }

  const counts = useMemo(() => ({
    PENDING: actions.filter((a) => TAB_TO_STATUSES.PENDING.includes(a.status)).length,
    APPROVED: actions.filter((a) => TAB_TO_STATUSES.APPROVED.includes(a.status)).length,
    EXECUTED: actions.filter((a) => TAB_TO_STATUSES.EXECUTED.includes(a.status)).length,
    REJECTED: actions.filter((a) => TAB_TO_STATUSES.REJECTED.includes(a.status)).length,
  }), [actions]);

  const filteredActions = actions.filter((a) => TAB_TO_STATUSES[tab]?.includes(a.status));

  return (
    <div className="cs-page">
      <div className="cs-page-header">
        <div>
          <h1 className="cs-page-title">SOAR Response Actions &amp; AI Proposals</h1>
          <p className="cs-page-subtitle">
            Dual-control containment queue. AI recommendations and response requests require explicit human approval before execution.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Button variant="secondary" onClick={fetchAll} disabled={loading}>
            <RefreshIcon size={14} /> Refresh
          </Button>
          <Button variant="primary" onClick={openNewModal}>
            <PlusIcon size={15} /> Request Action
          </Button>
        </div>
      </div>

      <div style={{ marginBottom: 18 }}>
        <Tabs
          activeTab={tab}
          onChange={setTab}
          tabs={[
            { id: 'PENDING', label: 'Pending', count: counts.PENDING },
            { id: 'APPROVED', label: 'Approved', count: counts.APPROVED },
            { id: 'EXECUTED', label: 'Executed', count: counts.EXECUTED },
            { id: 'REJECTED', label: 'Rejected', count: counts.REJECTED },
          ]}
        />
      </div>

      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Skeleton height={110} />
          <Skeleton height={110} />
        </div>
      ) : filteredActions.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ShieldIcon size={22} />}
            title={`No ${tab.toLowerCase()} response actions`}
            description="Response actions requested by analysts or incidents appear here for dual-control review."
          />
        </Card>
      ) : (
        <div className="cs-grid-2">
          {filteredActions.map((act) => (
            <Card
              key={act.actionId}
              title={act.actionType}
              subtitle={`ID: ${act.actionId} · Incident: ${act.incidentId || 'GENERAL'}`}
              actions={<Badge tone={STATUS_TONE[act.status] || 'neutral'}>{act.status}</Badge>}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
                <div><strong>Requester:</strong> {act.requester}</div>
                <div><strong>Target Device / Host:</strong> <code>{act.deviceId || '—'}</code></div>
                <div>
                  <strong>Parameters:</strong>{' '}
                  <code style={{ fontFamily: 'var(--cs-font-mono)', fontSize: 11.5 }}>
                    {JSON.stringify(act.parameters || {})}
                  </code>
                </div>
                {act.approver && <div><strong>Reviewed By:</strong> {act.approver}</div>}
                {act.result?.error && <div style={{ color: 'var(--cs-danger)' }}><strong>Note:</strong> {act.result.error}</div>}

                <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  {act.status === 'PENDING' && canApprove && (
                    <>
                      <Button size="sm" variant="success" loading={busyId === act.actionId} onClick={() => handleActionApprove(act.actionId)}>
                        <CheckIcon size={13} /> Approve
                      </Button>
                      <Button size="sm" variant="danger" disabled={busyId === act.actionId} onClick={() => setRejectDialog({ kind: 'action', id: act.actionId })}>
                        <XIcon size={13} /> Reject
                      </Button>
                    </>
                  )}
                  {act.status === 'APPROVED' && canExecute && (
                    <Button size="sm" variant="primary" loading={busyId === act.actionId} onClick={() => handleActionExecute(act.actionId)}>
                      Execute Action
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* AI Copilot Proposals Section */}
      <div style={{ marginTop: 28 }}>
        <Card
          title="AI Copilot Action Proposals"
          subtitle="Advisory actions proposed by the AI Copilot awaiting human authorization."
        >
          {proposals.length === 0 ? (
            <EmptyState
              title="No AI Proposals Pending"
              description="When the AI Copilot recommends containment or isolation, proposals appear here for operator approval."
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {proposals.map((prop) => (
                <div
                  key={prop.proposalId}
                  style={{
                    display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center',
                    gap: 12, padding: 14, borderRadius: 10, border: '1px solid var(--cs-border)',
                    background: 'var(--cs-bg-subtle)',
                  }}
                >
                  <div style={{ flex: 1, minWidth: 240 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <strong>{prop.actionType}</strong>
                      <Badge tone={STATUS_TONE[prop.status] || 'neutral'}>{prop.status}</Badge>
                      <code style={{ fontSize: 11, color: 'var(--cs-text-muted)' }}>{prop.proposalId}</code>
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--cs-text-muted)' }}>
                      Target: <strong>{prop.target}</strong> · Incident: {prop.incidentId || 'GENERAL'} · {prop.justification}
                    </div>
                  </div>
                  {prop.status === 'PENDING' && canApprove && (
                    <div style={{ display: 'flex', gap: 8 }}>
                      <Button size="sm" variant="success" loading={busyId === prop.proposalId} onClick={() => handleProposalApprove(prop.proposalId)}>
                        <CheckIcon size={13} /> Approve
                      </Button>
                      <Button size="sm" variant="danger" disabled={busyId === prop.proposalId} onClick={() => setRejectDialog({ kind: 'proposal', id: prop.proposalId })}>
                        <XIcon size={13} /> Reject
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Reject Reason Modal */}
      <Modal
        open={Boolean(rejectDialog)}
        onClose={() => setRejectDialog(null)}
        title={`Reject ${rejectDialog?.id || ''}`}
        maxWidth={440}
      >
        <form onSubmit={handleRejectSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, fontWeight: 600 }}>
            Rejection Reason *
            <textarea
              rows={3}
              required
              className="cs-textarea"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Explain why this action is rejected..."
            />
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" onClick={() => setRejectDialog(null)}>Cancel</Button>
            <Button type="submit" variant="danger" loading={busyId === rejectDialog?.id}>Confirm Rejection</Button>
          </div>
        </form>
      </Modal>

      {/* Request Response Action Modal */}
      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="Request Response Action"
        subtitle="Uses client-side idempotency key to prevent duplicate requests."
      >
        <form onSubmit={handleCreateAction} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, fontWeight: 600 }}>
            Action Type
            <select
              className="cs-select"
              value={newForm.actionType}
              onChange={(e) => setNewForm((f) => ({ ...f, actionType: e.target.value }))}
            >
              <option value="ISOLATE_ENDPOINT">ISOLATE_ENDPOINT</option>
              <option value="REVOKE_DEVICE_CREDENTIAL">REVOKE_DEVICE_CREDENTIAL</option>
              <option value="TERMINATE_SUSPICIOUS_PROCESS">TERMINATE_SUSPICIOUS_PROCESS</option>
              <option value="QUARANTINE_FILE">QUARANTINE_FILE</option>
            </select>
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, fontWeight: 600 }}>
            Incident ID (optional)
            <input
              type="text"
              className="cs-input"
              value={newForm.incidentId}
              onChange={(e) => setNewForm((f) => ({ ...f, incidentId: e.target.value }))}
              placeholder="INC-12345"
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, fontWeight: 600 }}>
            Target Device ID
            <input
              type="text"
              className="cs-input"
              value={newForm.deviceId}
              onChange={(e) => setNewForm((f) => ({ ...f, deviceId: e.target.value }))}
              placeholder="DEV-..."
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, fontWeight: 600 }}>
            Target IP (for endpoint isolation)
            <input
              type="text"
              className="cs-input"
              value={newForm.ip}
              onChange={(e) => setNewForm((f) => ({ ...f, ip: e.target.value }))}
              placeholder="198.51.100.77"
            />
          </label>
          <div style={{ fontSize: 11, color: 'var(--cs-text-muted)' }}>
            Idempotency Key: <code>{newForm.idempotencyKey}</code>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
            <Button variant="secondary" onClick={() => setNewOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" loading={busyId === 'create'}>Submit Request</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
