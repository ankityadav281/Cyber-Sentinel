import { AlertOctagonIcon, AlertTriangleIcon, InfoIcon, CheckCircleIcon } from './Icons';

export function Badge({ children, tone = 'neutral', className = '', style }) {
  return (
    <span className={`cs-badge cs-badge-${tone} ${className}`.trim()} style={style}>
      {children}
    </span>
  );
}

const SEVERITY_META = {
  CRITICAL: { icon: AlertOctagonIcon, label: 'CRITICAL' },
  HIGH: { icon: AlertTriangleIcon, label: 'HIGH' },
  MEDIUM: { icon: AlertTriangleIcon, label: 'MEDIUM' },
  LOW: { icon: InfoIcon, label: 'LOW' },
  INFO: { icon: CheckCircleIcon, label: 'INFO' },
};

export function SeverityBadge({ severity = 'INFO', style }) {
  const norm = String(severity || 'INFO').toUpperCase();
  const meta = SEVERITY_META[norm] || SEVERITY_META.INFO;
  const Icon = meta.icon;
  return (
    <span className={`cs-badge cs-sev-${SEVERITY_META[norm] ? norm : 'INFO'}`} style={style}>
      <Icon size={12} />
      <span>{meta.label}</span>
    </span>
  );
}
