import { useEffect } from 'react';
import { XIcon, AlertTriangleIcon } from './Icons';
import { Button } from './Button';

export function Modal({ open, onClose, title, subtitle, children, footer, maxWidth = 540 }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="cs-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={title || 'Dialog'}>
      <div className="cs-modal" style={{ maxWidth }} onClick={(e) => e.stopPropagation()}>
        <div className="cs-card-header">
          <div>
            {title && <h2 className="cs-card-title" style={{ fontSize: 16 }}>{title}</h2>}
            {subtitle && <p className="cs-card-subtitle">{subtitle}</p>}
          </div>
          <button
            type="button"
            className="cs-btn cs-btn-ghost cs-btn-sm"
            onClick={onClose}
            aria-label="Close modal"
          >
            <XIcon size={16} />
          </button>
        </div>
        <div className="cs-card-body" style={{ overflowY: 'auto' }}>
          {children}
        </div>
        {footer && (
          <div style={{
            padding: '12px 20px',
            borderTop: '1px solid var(--cs-border)',
            background: 'var(--cs-surface-elevated)',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 10,
          }}>
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function Drawer({ open, onClose, title, subtitle, children, width = 520 }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="cs-drawer-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={title || 'Details'}>
      <div className="cs-drawer" style={{ maxWidth: width }} onClick={(e) => e.stopPropagation()}>
        <div className="cs-card-header">
          <div>
            {title && <h2 className="cs-card-title" style={{ fontSize: 15 }}>{title}</h2>}
            {subtitle && <p className="cs-card-subtitle">{subtitle}</p>}
          </div>
          <button
            type="button"
            className="cs-btn cs-btn-ghost cs-btn-sm"
            onClick={onClose}
            aria-label="Close drawer"
          >
            <XIcon size={16} />
          </button>
        </div>
        <div className="cs-card-body" style={{ overflowY: 'auto', flex: 1 }}>
          {children}
        </div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed?',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = true,
  loading = false,
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      maxWidth={440}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <div style={{
          padding: 8,
          borderRadius: 8,
          background: danger ? 'var(--cs-danger-soft)' : 'var(--cs-warning-soft)',
          color: danger ? 'var(--cs-danger)' : 'var(--cs-warning)',
          flexShrink: 0,
        }}>
          <AlertTriangleIcon size={18} />
        </div>
        <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5, color: 'var(--cs-text-muted)' }}>
          {message}
        </p>
      </div>
    </Modal>
  );
}
