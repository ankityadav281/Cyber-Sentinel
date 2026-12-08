export const ROLES = {
  ADMIN: 'ADMIN',
  SOC_ANALYST: 'SOC_ANALYST',
  SECURITY_ENGINEER: 'SECURITY_ENGINEER',
  ENDPOINT_OPERATOR: 'ENDPOINT_OPERATOR',
  VIEWER: 'VIEWER',
};

export const PERMISSIONS = {
  USERS_READ: 'users:read',
  USERS_WRITE: 'users:write',
  USERS_DELETE: 'users:delete',
  DEVICES_READ: 'devices:read',
  DEVICES_WRITE: 'devices:write',
  DEVICES_DELETE: 'devices:delete',
  DEVICES_ISOLATE: 'devices:isolate',
  TELEMETRY_READ: 'telemetry:read',
  TELEMETRY_WRITE: 'telemetry:write',
  TELEMETRY_INGEST: 'telemetry:ingest',
  DETECTIONS_READ: 'detections:read',
  DETECTIONS_WRITE: 'detections:write',
  INCIDENTS_READ: 'incidents:read',
  INCIDENTS_WRITE: 'incidents:write',
  INCIDENTS_STATUS: 'incidents:status',
  INCIDENTS_NOTE: 'incidents:note',
  INCIDENTS_CLOSE: 'incidents:close',
  THREATS_READ: 'threats:read',
  THREATS_WRITE: 'threats:write',
  MALWARE_READ: 'malware:read',
  MALWARE_ANALYZE: 'malware:analyze',
  RULES_READ: 'rules:read',
  RULES_WRITE: 'rules:write',
  RULES_DELETE: 'rules:delete',
  RESPONSE_EXECUTE: 'response:execute',
  RESPONSE_APPROVE: 'response:approve',
  AUDIT_READ: 'audit:read',
  SYSTEM_READ: 'system:read',
  SYSTEM_WRITE: 'system:write',
  AI_CHAT: 'ai:chat',
};

const ROLE_PERMISSIONS = {
  [ROLES.ADMIN]: Object.values(PERMISSIONS),
  [ROLES.SOC_ANALYST]: [
    PERMISSIONS.INCIDENTS_READ,
    PERMISSIONS.INCIDENTS_WRITE,
    PERMISSIONS.INCIDENTS_STATUS,
    PERMISSIONS.INCIDENTS_NOTE,
    PERMISSIONS.INCIDENTS_CLOSE,
    PERMISSIONS.DETECTIONS_READ,
    PERMISSIONS.DETECTIONS_WRITE,
    PERMISSIONS.TELEMETRY_READ,
    PERMISSIONS.DEVICES_READ,
    PERMISSIONS.THREATS_READ,
    PERMISSIONS.MALWARE_READ,
    PERMISSIONS.MALWARE_ANALYZE,
    PERMISSIONS.RULES_READ,
    PERMISSIONS.AUDIT_READ,
    PERMISSIONS.RESPONSE_APPROVE,
    PERMISSIONS.AI_CHAT,
    PERMISSIONS.TELEMETRY_INGEST,
  ],
  [ROLES.SECURITY_ENGINEER]: [
    PERMISSIONS.RULES_READ,
    PERMISSIONS.RULES_WRITE,
    PERMISSIONS.RULES_DELETE,
    PERMISSIONS.THREATS_READ,
    PERMISSIONS.THREATS_WRITE,
    PERMISSIONS.MALWARE_READ,
    PERMISSIONS.MALWARE_ANALYZE,
    PERMISSIONS.DETECTIONS_READ,
    PERMISSIONS.DETECTIONS_WRITE,
    PERMISSIONS.INCIDENTS_READ,
    PERMISSIONS.TELEMETRY_READ,
    PERMISSIONS.DEVICES_READ,
    PERMISSIONS.AUDIT_READ,
    PERMISSIONS.AI_CHAT,
  ],
  [ROLES.ENDPOINT_OPERATOR]: [
    PERMISSIONS.DEVICES_READ,
    PERMISSIONS.DEVICES_WRITE,
    PERMISSIONS.DEVICES_DELETE,
    PERMISSIONS.DEVICES_ISOLATE,
    PERMISSIONS.RESPONSE_EXECUTE,
    PERMISSIONS.TELEMETRY_READ,
    PERMISSIONS.TELEMETRY_WRITE,
    PERMISSIONS.TELEMETRY_INGEST,
    PERMISSIONS.INCIDENTS_READ,
    PERMISSIONS.INCIDENTS_NOTE,
    PERMISSIONS.MALWARE_READ,
    PERMISSIONS.MALWARE_ANALYZE,
    PERMISSIONS.AUDIT_READ,
    PERMISSIONS.AI_CHAT,
  ],
  [ROLES.VIEWER]: [
    PERMISSIONS.INCIDENTS_READ,
    PERMISSIONS.DETECTIONS_READ,
    PERMISSIONS.THREATS_READ,
    PERMISSIONS.DEVICES_READ,
    PERMISSIONS.TELEMETRY_READ,
    PERMISSIONS.AUDIT_READ,
  ],
};

export function normalizeRole(role) {
  if (!role || typeof role !== 'string') return ROLES.VIEWER;
  const upper = role.trim().toUpperCase();
  if (upper === 'ADMIN' || upper === 'ADMINISTRATOR' || upper === 'SUPERADMIN') return ROLES.ADMIN;
  if (upper === 'SOC_ANALYST' || upper === 'SENIOR_ANALYST' || upper === 'ANALYST' || upper === 'OPERATOR') return ROLES.SOC_ANALYST;
  if (upper === 'SECURITY_ENGINEER' || upper === 'SECENG' || upper === 'ENGINEER') return ROLES.SECURITY_ENGINEER;
  if (upper === 'ENDPOINT_OPERATOR' || upper === 'ENDPOINT_ADMIN' || upper === 'DEVICE_ADMIN') return ROLES.ENDPOINT_OPERATOR;
  if (upper === 'VIEWER' || upper === 'READONLY' || upper === 'AUDITOR') return ROLES.VIEWER;
  return upper;
}

export function hasPermission(role, permission) {
  if (!role || !permission) return false;
  const norm = normalizeRole(role);
  if (norm === ROLES.ADMIN) return true;
  const perms = ROLE_PERMISSIONS[norm];
  return Array.isArray(perms) && perms.includes(permission);
}

export function hasAnyPermission(role, permissions = []) {
  if (!permissions || permissions.length === 0) return true;
  return permissions.some((p) => hasPermission(role, p));
}
