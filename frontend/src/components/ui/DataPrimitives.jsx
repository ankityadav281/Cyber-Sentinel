import { useState, useMemo } from 'react';
import { CopyIcon, CheckIcon, ShieldIcon } from './Icons';
import { Button } from './Button';

export function Tabs({ tabs = [], activeTab, onChange }) {
  return (
    <div className="cs-tabs" role="tablist">
      {tabs.map((tab) => {
        const active = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            className={`cs-tab ${active ? 'active' : ''}`}
            onClick={() => onChange(tab.id)}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span style={{
                fontSize: 11,
                padding: '1px 6px',
                borderRadius: 999,
                background: active ? 'var(--cs-primary)' : 'var(--cs-surface-elevated)',
                color: active ? 'var(--cs-primary-contrast)' : 'var(--cs-text-muted)',
              }}>
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Skeleton({ width = '100%', height = 16, lines = 1, style }) {
  if (lines > 1) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {Array.from({ length: lines }).map((_, idx) => (
          <div
            key={idx}
            className="cs-skeleton"
            style={{ width: idx === lines - 1 ? '72%' : width, height, ...style }}
          />
        ))}
      </div>
    );
  }
  return <div className="cs-skeleton" style={{ width, height, ...style }} />;
}

export function EmptyState({ icon, title, description, action }) {
  return (
    <div style={{
      padding: '44px 20px',
      textAlign: 'center',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 10,
      color: 'var(--cs-text-muted)',
    }}>
      <div style={{
        width: 48,
        height: 48,
        borderRadius: 12,
        background: 'var(--cs-primary-soft)',
        color: 'var(--cs-primary)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
        {icon || <ShieldIcon size={22} />}
      </div>
      <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--cs-text)' }}>{title}</div>
      {description && (
        <div style={{ fontSize: 13, maxWidth: 420, lineHeight: 1.5 }}>{description}</div>
      )}
      {action && <div style={{ marginTop: 6 }}>{action}</div>}
    </div>
  );
}

export function CopyButton({ text, label = 'Copy', copiedLabel = 'Copied', size = 'sm', variant = 'secondary' }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(String(text ?? ''));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (_) {}
  }

  return (
    <Button size={size} variant={variant} onClick={handleCopy} aria-label={copied ? copiedLabel : label}>
      {copied ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
      <span>{copied ? copiedLabel : label}</span>
    </Button>
  );
}

export function Tooltip({ content, children }) {
  return (
    <span title={content} style={{ display: 'inline-flex', alignItems: 'center' }}>
      {children}
    </span>
  );
}

export function Stepper({ steps = [], currentStepId, allowedNextIds = [], onStepClick, disabled = false }) {
  const currentIdx = steps.findIndex((s) => s.id === currentStepId);

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
      {steps.map((step, idx) => {
        const isCurrent = step.id === currentStepId;
        const isAllowed = allowedNextIds.includes(step.id);
        const isCompleted = currentIdx > idx && !isAllowed;

        return (
          <button
            key={step.id}
            type="button"
            disabled={disabled || isCurrent || (!isAllowed && Boolean(onStepClick))}
            onClick={() => isAllowed && onStepClick?.(step.id)}
            title={
              isCurrent
                ? `Current stage: ${step.label}`
                : isAllowed
                  ? `Transition to ${step.label}`
                  : `Transition from ${currentStepId} to ${step.label} is not permitted`
            }
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '5px 10px',
              borderRadius: 'var(--cs-radius-sm)',
              border: `1px solid ${isCurrent ? 'var(--cs-primary)' : isAllowed ? 'var(--cs-border-strong)' : 'var(--cs-border)'}`,
              background: isCurrent
                ? 'var(--cs-primary)'
                : isAllowed
                  ? 'var(--cs-primary-soft)'
                  : isCompleted
                    ? 'var(--cs-success-soft)'
                    : 'transparent',
              color: isCurrent
                ? 'var(--cs-primary-contrast)'
                : isAllowed
                  ? 'var(--cs-primary)'
                  : isCompleted
                    ? 'var(--cs-success)'
                    : 'var(--cs-text-faint)',
              fontSize: 11,
              fontWeight: 700,
              cursor: isAllowed && !disabled ? 'pointer' : 'default',
              opacity: isCurrent || isAllowed || isCompleted ? 1 : 0.45,
            }}
          >
            <span>{idx + 1}.</span>
            <span>{step.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Table({
  columns = [],
  data = [],
  rowKey = 'id',
  pageSize = 10,
  emptyTitle = 'No records found',
  emptyDescription = '',
  emptyAction = null,
  onRowClick = null,
}) {
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);

  const sorted = useMemo(() => {
    if (!sortKey) return data;
    const copy = [...data];
    copy.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (av === bv) return 0;
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      return sortDir === 'asc'
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
    return copy;
  }, [data, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  function toggleSort(key) {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setPage(1);
  }

  if (data.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />;
  }

  return (
    <div>
      <div className="cs-table-wrap">
        <table className="cs-table">
          <thead>
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  onClick={() => col.sortable && toggleSort(col.key)}
                  style={{ cursor: col.sortable ? 'pointer' : 'default', userSelect: 'none' }}
                >
                  <span>{col.label}</span>
                  {col.sortable && sortKey === col.key && (
                    <span style={{ marginLeft: 4 }}>{sortDir === 'asc' ? '▲' : '▼'}</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paged.map((row, i) => (
              <tr
                key={typeof rowKey === 'function' ? rowKey(row) : (row[rowKey] || i)}
                onClick={() => onRowClick?.(row)}
                style={{ cursor: onRowClick ? 'pointer' : 'default' }}
              >
                {columns.map((col) => (
                  <td key={col.key}>
                    {col.render ? col.render(row) : (row[col.key] ?? '—')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 14px',
          borderTop: '1px solid var(--cs-border)',
          fontSize: 12,
          color: 'var(--cs-text-muted)',
        }}>
          <span>
            Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, sorted.length)} of {sorted.length}
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <Button size="sm" variant="secondary" disabled={safePage <= 1} onClick={() => setPage((p) => p - 1)}>
              Prev
            </Button>
            <span style={{ alignSelf: 'center', padding: '0 6px' }}>
              Page {safePage} / {totalPages}
            </span>
            <Button size="sm" variant="secondary" disabled={safePage >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
