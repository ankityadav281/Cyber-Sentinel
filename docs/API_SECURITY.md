# Cyber Sentinel — Complete API Security & Hardening Reference

## 1. Security Architecture & Threat Model

Cyber Sentinel APIs enforce defense-in-depth security across all ingestion, detection, incident, and administrative endpoints:

```
Inbound HTTP Request
  │
  ├──► [1] Transport Hardening (Helmet, Strict CORS, X-Request-ID)
  ├──► [2] Request-Size & Strict JSON Parser (Rejects prototypes, 10MB bounds)
  ├──► [3] Rate Limiting (IP & user-scoped rate limiters with 429 backoff)
  ├──► [4] Authentication (HS256 JWT, rotating refresh tokens, device HMAC tokens)
  ├──► [5] Authorization & RBAC (ADMIN, SOC_ANALYST, SECURITY_ENGINEER, ENDPOINT_OPERATOR, VIEWER)
  ├──► [6] Input Validation & Mass-Assignment Defense (Schema allowlists)
  ├──► [7] Safe Execution (Parameterized SQL, 0o600 isolated quarantine, zero shell execution)
  ├──► [8] Safe Error Handling (Zero stack trace leaks in responses)
  └──► [9] Cryptographic Audit Logging (Distributed tracing, tamper-evident hash chains)
```

---

## 2. API Security Controls

### A. Authentication & Session Security
- **JWT Verification**: Strict `HS256` algorithm enforcement; access token lifetime defaults to `1h` in production / `2h` in development (configurable via `JWT_EXPIRES_IN`).
- **Refresh Token Rotation**: SHA-256 hashed 7-day refresh tokens with `family_id`-based reuse detection.
- **Device Authentication**: Enrolled endpoints authenticate via `X-Device-ID`, `X-Timestamp`, `X-Nonce`, and `X-Signature` HMAC-SHA256 verification (or `X-Device-Token` in non-production environments).

### B. Authorization & IDOR Protection
- **Role-Based Access Control**:
  - `ADMIN`: Full configuration, user management, device revocation, rule management, and response approval/execution.
  - `SOC_ANALYST`: Incident triage & closure, response action & AI proposal approval (`RESPONSE_APPROVE`), malware analysis, and audit read.
  - `SECURITY_ENGINEER`: SIEM rule creation/tuning (`RULES_WRITE`/`DELETE`), threat intel write, malware analysis, and audit read.
  - `ENDPOINT_OPERATOR`: Device enrollment/rotation/isolation, telemetry ingestion, response action execution (`RESPONSE_EXECUTE`), and audit read.
  - `VIEWER`: Read-only access across incidents, detections, threat intel, devices, telemetry, and audit logs.
- **IDOR Defense**: All mutating endpoints verify that the target resource belongs to or is assignable by the authenticated user.

### C. Mass-Assignment & Injection Protection
- **Mass-Assignment Defense**: Request validators strictly extract allowlisted properties, ignoring attempts to inject `role: "ADMIN"` or internal flags during registration or profile updates.
- **SQL Injection Defense**: All PostgreSQL interactions utilize parameterized queries (`$1, $2, ...`), completely forbidding string concatenation.
- **Command Injection Defense**: Dynamic evaluation (`eval`, `exec`, `spawn`, `Function`) is prohibited on user input.

### D. Safe Error Handling
- **No Stack Traces**: All unhandled exceptions catch at top-level middleware, logging details internally with `X-Request-ID` and returning standardized client errors (`{"error": "...", "requestId": "..."}`).

---

## 3. Endpoint Security Matrix

| Route Group | Endpoints | Auth & RBAC | Input/Output Bounds | Protection Mechanisms |
| :--- | :--- | :--- | :--- | :--- |
| **`/api/auth`** | `/login`, `/register`, `/me`, `/profile` | Public / JWT Auth | Password complexity, 128-char limit | Brute-force lockout, TOTP MFA, Mass-assignment stripping |
| **`/api/incidents`** | `GET /`, `POST /`, `PATCH /:id`, `/status` | `requireAuth`, RBAC | NIST 8-state machine schema | Immutable timeline chains, state transition validation |
| **`/api/response-actions`** | `/request`, `/:id/approve`, `/:id/reject`, `/:id/execute`| `SOC_ANALYST` (Approve/Reject) · `ENDPOINT_OPERATOR` (Execute) · `ADMIN` | Allowlisted structured operations | Mandatory human approval, idempotency, 30s timeout |
| **`/api/malware`** | `/analyze`, `/quarantine`, `/quarantine/:id` | `SOC_ANALYST` / `SECURITY_ENGINEER` / `ENDPOINT_OPERATOR` / `ADMIN` | Magic bytes, 10MB bounds | Non-executable `0o600` storage, random UUID naming |
| **`/api/chatbot`** | `/message`, `/recommend`, `/proposals` | `requireAuth`, `RESPONSE_APPROVE` | Prompt injection sanitizer | Inert evidence delimiters, outbound secret scrubber |
| **`/api/events`** | `/`, `/rules`, `PATCH /rules/:id`, `/detections`, `/analytics` | Telemetry HMAC / JWT (`RULES_WRITE`) | Canonical event schema | Anti-prototype pollution, UUID validation |
| **`/api/audit-logs`** | `GET /` (`?action=...`) | Authenticated roles with `AUDIT_READ` (legacy `requireRole(['admin', 'senior_analyst'])` on route) | Pagination & action filter | Tamper-evident read-only audit logs |
