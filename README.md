# Cyber Sentinel — Autonomous SOC, EDR & AI Threat Monitoring Platform

**Cyber Sentinel** is a full-stack Security Operations Center (SOC), Endpoint Detection & Response (EDR), and AI-assisted incident investigation platform built with Node.js/Express, Socket.IO, React 18, and Vite.

---

## Repository Structure

The repository is organized into three top-level directories:

```text
Cyber Sentinel/
├── backend/       # Express REST API, Socket.IO real-time engine, SIEM/EDR services, repositories, and test suites
├── frontend/      # React 18 + Vite 5 single-page SOC dashboard (Light & Dark themes)
├── docs/          # Technical architecture, security specifications, audit reports, and OpenAPI schema
├── render.yaml    # Render Blueprint (Node API, Vite Static Site, PostgreSQL)
└── README.md      # Project overview and setup guide
```

---

## Key Capabilities

- **Zero-Trust Identity & RBAC**: Bcrypt (`cost=12`) password hashing, progressive brute-force lockout, RFC 6238 TOTP MFA, HS256 JWT access tokens (`JWT_EXPIRES_IN`), rotating SHA-256 refresh tokens with replay family revocation, and 5 canonical RBAC roles (`ADMIN`, `SOC_ANALYST`, `SECURITY_ENGINEER`, `ENDPOINT_OPERATOR`, `VIEWER`).
- **Real-Time Telemetry & Detection**: Live Socket.IO event streaming, HMAC-SHA256 endpoint telemetry ingestion (`/api/events`) with nonce replay protection, event normalization, and multi-stage SIEM correlation mapped to MITRE ATT&CK.
- **Threat Intelligence Integration**: Live threat feed synchronization (Feodo Tracker botnet C2 IOCs, FIRST.org EPSS scores, CISA KEV catalog) with offline static fallbacks.
- **Incident Lifecycle & Immutable Timeline**: NIST/SANS-aligned incident triage workflow with SHA-256 hash-chained timeline events and forensic notes.
- **Static PE Malware Analysis & Quarantine**: In-memory PE header parser, Shannon entropy inspection, magic-byte/archive validation, and `0o600` non-executable quarantine storage.
- **Advisory AI Security Copilot**: Google Gemini (`gemini-flash-lite-latest` / `gemini-3.5-flash-lite` failover cascade) ReAct investigation workflow with offline deterministic fallback, indirect prompt-injection delimiters, secret scrubbing, and human-in-the-loop approval for response actions (`/api/response-actions`).
- **Dual Persistence Mode**: PostgreSQL relational schema & checksum-verified migrations (`backend/src/data/migrations/`) with automatic offline persistent JSON fallback (`backend/src/data/`).

---

## Quick Start

### Prerequisites

- **Node.js**: v20.x or v22.x LTS (with `npm`)
- **PostgreSQL**: Optional (runs in offline persistent JSON mode when `DATABASE_URL` is omitted)

### 1. Configure & Start the Backend (`port 5000`)

```bash
npm --prefix backend install
```

Copy [backend/.env.example](backend/.env.example) to `backend/.env` and customize environment variables as needed (`NODE_ENV`, `PORT`, `JWT_SECRET`, `DEVICE_SECRET`, optional `DATABASE_URL`, `GEMINI_API_KEY`).

```bash
# Start backend API & WebSocket server
npm --prefix backend run start

# Or start with nodemon auto-reload in development
npm --prefix backend run dev
```

Health & readiness endpoints:
- `GET http://localhost:5000/health`
- `GET http://localhost:5000/ready`
- `GET http://localhost:5000/metrics`

### 2. Start the Frontend (`port 5173`)

```bash
npm --prefix frontend install
npm --prefix frontend run dev
```

Open `http://localhost:5173` in your browser. Register a new account via `/register` (includes live passcode strength evaluation and policy checklist) and sign in via `/login`.

### Production Frontend Build

```bash
npm --prefix frontend run build
```

### Deploy on Render (Blueprint)

Use [render.yaml](render.yaml) via **Render Dashboard → New + → Blueprint**:
- Provisions `cyber-sentinel-backend` (Node Web Service), `cyber-sentinel-frontend` (Vite Static Site with SPA `/* -> /index.html` rewrite), and `cyber-sentinel-db` (PostgreSQL).
- Prompts for `GEMINI_API_KEY` (`sync: false`) and auto-generates `JWT_SECRET`, `REFRESH_TOKEN_SECRET`, and `DEVICE_SECRET`.
- If Render appends a suffix to your Static Site hostname (different from `https://cyber-sentinel-frontend.onrender.com`), update `FRONTEND_URL` and `CORS_ORIGIN` on `cyber-sentinel-backend` to match the live Static Site URL.

---

## Frontend Routes

| Route | Page | Description |
| :--- | :--- | :--- |
| `/login`, `/register`, `/forgot-password`, `/reset-password` | Auth Flow | Sign-in, operator registration with passcode strength meter, MFA challenge, and recovery |
| `/` | Dashboard | Live threat radar, SOC telemetry charts, KPI metrics, and live incident stream |
| `/incidents` | Incidents & Forensics | Incident lifecycle triage, evidence tracking, and hash-chained forensic timelines |
| `/response-actions` | Response Queue | Human-approved containment actions (`ISOLATE_ENDPOINT`, process termination, IP blocking) |
| `/assistant` | AI Copilot | Real-time AI investigation assistant and defensive recommendations |
| `/devices` | Device Fleet | Enrolled endpoint management, secret rotation, and isolation status |
| `/malware` | Malware Analyzer | Static PE analysis, entropy scoring, and quarantine management |
| `/detections` | Detections & Rules | SIEM correlation rules and detection events |
| `/threat-intel` | Threat Radar & IOCs | Live IOC feeds, CISA KEV vulnerabilities, and EPSS scoring |
| `/log-analyzer` | SIEM Log Analyzer | Log parsing, inspection, and rule correlation |
| `/vuln-scanner` | Vulnerability Scanner | Host/service exposure & CVE assessment |
| `/protection-center` | Protection Center | Phishing/URL analysis, malicious link inspection, and blocking controls |
| `/sandbox` | Sandbox | Safe payload & behavioral inspection workspace |
| `/security-tools` | Security & Crypto Suite | Cryptographic & defensive analyst utilities |
| `/audit-logs` | Audit Logs | Immutable SOC operational & security audit trail |
| `/settings` | System Health | Runtime status, configuration health, and metrics |
| `/profile` | Operator Clearance | Account profile, MFA setup, and session controls |

---

## Verification & Test Suites

Standalone backend verification scripts are located in `backend/`:

```bash
# Run core end-to-end pipeline verification
npm --prefix backend run test:pipeline

# Run core security & pipeline test bundle
npm --prefix backend run test:all
```

Additional domain suites available via `npm --prefix backend run <script>`:
- `test:auth` — Authentication, JWT algorithm pinning, refresh token rotation, and lockout (`test_authentication_security.js`)
- `test:rbac` — RBAC & IDOR enforcement (`test_rbac_authorization.js`)
- `test:device` — Device enrollment & credential lifecycle (`test_device_enrollment.js`)
- `test:telemetry` — HMAC-SHA256 telemetry signing & replay checks (`test_telemetry_security.js`)
- `test:schema` — Event normalization & prototype-pollution defense (`test_event_schema_security.js`)
- `test:detection` — Modular SIEM detection rules (`test_modular_detection_engine.js`)
- `test:mitre` — MITRE ATT&CK mapping (`test_mitre_attack_integration.js`)
- `test:incident` & `test:timeline` — Incident state machine & SHA-256 hash chains
- `test:malware` & `test:upload` — Static PE analysis, Zip Slip, and upload boundaries
- `test:ai` & `test:actions` — AI prompt-injection defenses & containment approval gates
- `test:db` — PostgreSQL schema migrations & transactional repositories (`test_database_integration.js`)
- `test:worst-case` & `test:adversarial` — Event-storm stress & adversarial security verification

---

## Documentation Index

All detailed specifications reside in [`docs/`](docs/):

- **Architecture & API**: [ARCHITECTURE.md](docs/ARCHITECTURE.md) · [OPENAPI.md](docs/OPENAPI.md) · [openapi.yaml](docs/openapi.yaml) · [CONFIGURATION.md](docs/CONFIGURATION.md) · [DATABASE.md](docs/DATABASE.md)
- **Authentication & Access**: [AUTHENTICATION.md](docs/AUTHENTICATION.md) · [API_SECURITY.md](docs/API_SECURITY.md) · [DEVICE_ENROLLMENT.md](docs/DEVICE_ENROLLMENT.md) · [DATA_PRIVACY.md](docs/DATA_PRIVACY.md)
- **Detection, Telemetry & Response**: [DETECTION_ENGINE.md](docs/DETECTION_ENGINE.md) · [EVENT_SCHEMA.md](docs/EVENT_SCHEMA.md) · [TELEMETRY_SECURITY.md](docs/TELEMETRY_SECURITY.md) · [MITRE_ATTCK.md](docs/MITRE_ATTCK.md) · [INCIDENT_MANAGEMENT.md](docs/INCIDENT_MANAGEMENT.md) · [INCIDENT_TIMELINE.md](docs/INCIDENT_TIMELINE.md) · [RESPONSE_ACTION_FRAMEWORK.md](docs/RESPONSE_ACTION_FRAMEWORK.md)
- **Malware, Uploads & AI Security**: [MALWARE_STATIC_ANALYSIS.md](docs/MALWARE_STATIC_ANALYSIS.md) · [UPLOAD_SECURITY.md](docs/UPLOAD_SECURITY.md) · [AI_SECURITY_MODEL.md](docs/AI_SECURITY_MODEL.md)
- **Security Audits, Resilience & Operations**: [THREAT_MODEL.md](docs/THREAT_MODEL.md) · [ARCHITECTURE_AUDIT.md](docs/ARCHITECTURE_AUDIT.md) · [FINAL_SECURITY_AUDIT.md](docs/FINAL_SECURITY_AUDIT.md) · [SECURITY_TESTING.md](docs/SECURITY_TESTING.md) · [DISASTER_RECOVERY.md](docs/DISASTER_RECOVERY.md) · [OBSERVABILITY.md](docs/OBSERVABILITY.md) · [PERFORMANCE.md](docs/PERFORMANCE.md) · [RELEASE_READINESS.md](docs/RELEASE_READINESS.md)
