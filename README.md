# EDMO 360 — AI Campaign Planner

**Intelligent Campaign Planning & Approval Platform** built for the fictional institution **Connected University**.

EDMO 360 enables higher-education marketing teams to plan multi-channel enrollment event campaigns, calculate deterministic channel budgets, generate contextual marketing assets offline (or optionally via Gemini), enforce strict server-side compliance and approval gates, execute simulated campaign launches, and audit every lifecycle action.

---

## Problem Statement

Higher-education enrollment teams frequently coordinate webinars, open houses, and info sessions across disconnected spreadsheets, docs, and ad tools. This creates three operational risks:

1. **Budget & Forecasting Drift** — Paid and organic channels get conflated, budgets exceed caps, and registration estimates lack transparent assumptions.
2. **Compliance & Brand Exposure** — Misleading claims (e.g., guaranteed admission or guaranteed employment), Google Search character-limit violations, and non-compliant email marketing consent checkboxes slip into live campaigns.
3. **Weak Governance & Auditability** — Edits made after approval bypass re-review, unauthorized roles access campaign tools, and teams lack an immutable trail of who approved or launched what.

EDMO 360 solves all three through a full-stack React + Node/Express + MongoDB platform where **all critical security, recalculation, compliance, and launch gates are enforced server-side**.

---

## Key Features

- **Role-Based JWT Authentication (RBAC)**:
  - `MARKETING`: Full access to Campaign Planner, Campaigns, Draft Studio, Compliance Center, Launch History, and Audit Logs.
  - `ADMISSIONS_ADVISOR`: Strictly blocked on the backend with **HTTP 403** across all restricted campaign/asset/audit/dashboard APIs (and **HTTP 401** when unauthenticated).
- **Dashboard Overview**: Live MongoDB aggregations and Recharts visualizations for budget allocation, channel distribution, campaign status distribution, recent campaigns, recently launched records, and audit activity. Seeded demo records are clearly labeled `Demo Data`.
- **Multi-Step Campaign Brief & Recommendation Engine**:
  - Supports 6 channels: **Meta Ads** ($25 CPR), **LinkedIn Ads** ($50 CPR), **Google Search Ads** ($20 CPR), **Retargeting** ($10 CPR), **Organic Social Media** ($0 CPR), and **Email Marketing** ($0 CPR).
  - Paid estimates use conservative rounded-down math (`floor(budget / CPR)`). Organic and email channels use configurable non-paid baseline models (never dividing by zero and never consuming paid budget).
  - Real-time recalculations on the client and mandatory independent recalculation on the server before plan approval.
  - Optional natural-language brief assistant (`ChatPlannerPanel`) that extracts fields into a preview and **always** requires explicit user confirmation.
- **Draft Studio & Provider-Abstracted Content Generation**:
  - Clean `TextGenerator` interface with two implementations:
    - `TemplateGenerator` (mandatory, 100% offline, contextual to event type, program, title, date/time, timezone, audience, and channel).
    - `GeminiGenerator` (optional via `GEMINI_API_KEY`, gracefully falls back to `TemplateGenerator` if unavailable).
  - Generates channel-specific **Ad Copy**, one **Landing Page**, and one **Registration Form** per approved campaign.
  - Shows which provider generated each asset and whether fallback was triggered.
- **Centralized Server-Side Compliance Center**:
  - Google Search limits: headline ≤ 30 chars, description ≤ 90 chars.
  - Prohibited admission promises (normalized, case-insensitive, word-boundary phrase detection).
  - Prohibited employment/outcome promises (configurable lists in `server/src/constants/compliance.js`).
  - Registration form email marketing consent verification: explicit checkbox, clear consent language, **optional** (`required: false`), and **unchecked by default** (`defaultChecked: false`).
  - Asset completeness verification across required content fields.
- **Approval & Invalidation Workflow**:
  - Asset lifecycle statuses: `DRAFT`, `EDITED`, `NEEDS_REVIEW`, `APPROVED`, `BLOCKED`.
  - Editing or regenerating an `APPROVED` asset automatically revokes approval and forces re-validation and fresh approval.
  - Server ignores any frontend-provided `status` or `complianceResults` payloads.
- **Simulated Campaign Launch (7 Server-Side Gates)**:
  - Blocks launch unless brief exists, plan is approved, ≥1 channel selected, all required assets exist, every asset is approved, every asset still passes fresh backend compliance validation, and the campaign has not already been launched (atomic update + unique `LaunchRecord.campaignId` prevent duplicate launches).
- **Immutable Audit Logs**:
  - Append-only MongoDB collection with server-generated timestamps, searchable and filterable by action, user email, and date range with pagination and metadata inspector.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite, JavaScript, Tailwind CSS, React Router DOM, Context API, Axios, Lucide React, Recharts, Framer Motion, React Hook Form |
| **Backend** | Node.js (ESM), Express.js, MongoDB Atlas, Mongoose, JWT, bcryptjs, Zod, Helmet, CORS, Express Rate Limit |
| **Testing** | Vitest, Supertest, mongodb-memory-server, React Testing Library, jsdom |
| **Deployment** | Vercel (Frontend), Render (Backend), MongoDB Atlas (Database) |

---

## Architecture Diagram

```mermaid
flowchart LR
  subgraph Client["Frontend (React + Vite on Vercel)"]
    UI["Dashboard & Pages\n(Overview, Planner, Studio,\nCompliance, Launch, Audit)"]
    API["Axios Client\n(JWT Interceptor)"]
    UI --> API
  end

  subgraph Server["Backend (Express.js on Render)"]
    MW["Security Middleware\n(Helmet, CORS, Rate Limit,\nAuth 401, RBAC 403, Zod)"]
    CTRL["Controllers\n(Auth, Campaigns, Assets,\nLaunch, Dashboard, Audit)"]
    SVC["Domain Services\n• RecommendationEngine\n• ComplianceService\n• TextGenerator Factory\n• AuditService"]
    TG["TemplateGenerator (Offline)\nGeminiGenerator (Optional Fallback)"]
    MW --> CTRL --> SVC
    SVC --> TG
  end

  DB[("MongoDB Atlas\nUsers • Campaigns • Assets\nLaunchRecords • AuditLogs")]

  API -- "HTTPS + Bearer JWT" --> MW
  SVC --> DB
```

---

## Campaign Approval & Launch Workflow

```mermaid
flowchart TD
  A["1. Create Campaign Brief\n(Draft Saved in MongoDB)"] --> B["2. Generate Recommendations\n(Paid CPR + Non-Paid Models)"]
  B --> C{"Budget <= Paid Cap\n& >=1 Channel?"}
  C -- No --> B
  C -- Yes --> D["3. Approve Campaign Plan\n(Server Recalculates & Logs)"]
  D --> E["4. Generate Assets\n(Ad Copy, Landing Page, Form)"]
  E --> F["5. Server Compliance Checks\n(Google 30/90, Claims, Consent, Completeness)"]
  F -- Fail --> G["Status: BLOCKED\nEdit or Regenerate in Studio"]
  G --> F
  F -- Pass --> H["6. Explicit Asset Approval\n(Marketing Role Only)"]
  H -- "Edited / Regenerated" --> I["Approval Revoked\nStatus: NEEDS_REVIEW"]
  I --> F
  H -- "All Assets Approved" --> J["7. Explicit Launch Confirmation"]
  J --> K["Simulated Launch Recorded\nCampaign Locked (HTTP 409 on Retry)"]
```

---

## Database Model Summary

- **User**: `name`, `email` (unique, lowercase), `passwordHash` (`select: false`), `role` (`MARKETING` | `ADMISSIONS_ADVISOR`), `department`, timestamps.
- **Campaign**: Brief metadata, `recommendations[]`, `selectedChannels[]`, `planSummary`, `planStatus`, `campaignStatus`, `isDemoData`, `createdBy`, `planApprovedBy/At`, `launchedBy/At`.
- **Asset**: `campaignId` (indexed), `type` (`AD_COPY` | `LANDING_PAGE` | `REGISTRATION_FORM`), `channel`, `title`, `content` (mixed), `status`, `complianceResults`, `generatedBy`, `fallbackUsed`, `revision`, `approvedBy/At`, `lastEditedBy/At`.
- **LaunchRecord**: `campaignId` (**unique** index preventing duplicate launches), channel & budget snapshot, `launchedAssets[]`, `simulated: true`, `launchedBy/Email/At`.
- **AuditLog**: Immutable fields (`userId`, `userEmail`, `userRole`, `action`, `entityType`, `entityId`, `metadata`), server-generated `createdAt` (no `updatedAt`).

---

## Compliance Rules

All compliance validation executes independently on the backend via `server/src/services/complianceService.js`:

1. **Google Search Character Limits** — `headline ≤ 30` chars, `description ≤ 90` chars.
2. **Prohibited Admission Promises** — Blocks phrases such as `"guaranteed admission"`, `"100% admission"`, `"guaranteed acceptance"`, `"direct admission guaranteed"`, etc. (case-insensitive, normalized, boundary-safe phrase matching — avoids false positives on words like `"admission requirements"`).
3. **Prohibited Outcome Promises** — Blocks phrases such as `"guaranteed job"`, `"guaranteed salary"`, `"guaranteed placement"`, `"guaranteed employment"`, etc.
4. **Email Marketing Consent** — Registration forms must include an explicit checkbox field with clear consent language, `required: false`, and `defaultChecked: false`.
5. **Asset Completeness** — Ensures all required copy, landing page, and registration form fields are non-empty.

---

## Role-Based Access Control (RBAC)

| Endpoint Group | Unauthenticated | `ADMISSIONS_ADVISOR` | `MARKETING` |
| --- | :---: | :---: | :---: |
| `GET /api/health` | 200 | 200 | 200 |
| `POST /api/auth/login` | 200 / 401 | 200 / 401 | 200 / 401 |
| `POST /api/auth/register` | 403 (disabled) | 403 (disabled) | 403 (disabled) |
| `GET /api/auth/me` | 401 | 200 | 200 |
| `GET /api/settings/meta` | 401 | 200 | 200 |
| `/api/dashboard/*` | 401 | **403** | 200 |
| `/api/campaigns/*` | 401 | **403** | 200 / 201 |
| `/api/assets/*` | 401 | **403** | 200 |
| `/api/launches` | 401 | **403** | 200 |
| `/api/audit-logs` | 401 | **403** | 200 |
| `/api/chat/*` | 401 | **403** | 200 |

---

## API Endpoint Overview

- **Auth**: `POST /api/auth/login`, `POST /api/auth/register` (disabled), `GET /api/auth/me`
- **Dashboard**: `GET /api/dashboard/stats`
- **Campaigns**:
  - `GET /api/campaigns`
  - `POST /api/campaigns`
  - `GET /api/campaigns/:id`
  - `PUT /api/campaigns/:id`
  - `POST /api/campaigns/:id/recommendations`
  - `POST /api/campaigns/:id/approve-plan`
  - `POST /api/campaigns/:id/launch`
- **Assets**:
  - `GET /api/assets`
  - `GET /api/campaigns/:id/assets`
  - `POST /api/campaigns/:id/generate-assets`
  - `PUT /api/assets/:id`
  - `POST /api/assets/:id/regenerate`
  - `POST /api/assets/:id/validate`
  - `POST /api/assets/:id/approve`
- **Launches**: `GET /api/launches`
- **Audit Logs**: `GET /api/audit-logs?page=1&limit=15&action=&userEmail=&search=&startDate=&endDate=`
- **Chat Assistant**: `POST /api/chat/parse-brief`

---

## Local Setup (5 Commands)

```bash
git clone https://github.com/Sahil-Singhhh/EDMO-360-Campaign-Planner.git && cd EDMO-360-Campaign-Planner
npm run install:all
cp server/.env.example server/.env && cp client/.env.example client/.env
npm run seed
npm run dev:server   # and in a second terminal: npm run dev:client
```

> **Windows PowerShell tip**: Copy env files with `Copy-Item server\.env.example server\.env` and `Copy-Item client\.env.example client\.env`.

---

## Environment Variables

### Backend (`server/.env`)
| Variable | Required | Description |
| --- | :---: | --- |
| `PORT` | No | Server port (default `5000`) |
| `NODE_ENV` | Yes | `development` / `production` / `test` |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string |
| `JWT_SECRET` | Yes | Strong random secret used to sign JWTs |
| `JWT_EXPIRES_IN` | No | Token lifetime (default `8h`) |
| `FRONTEND_URL` | Yes | Allowed CORS origin(s), comma-separated |
| `TEXT_GENERATOR_PROVIDER` | No | `template` (default, offline) or `gemini` |
| `GEMINI_API_KEY` | No | Optional Gemini API key (falls back safely if unset) |
| `GEMINI_MODEL` | No | Default `gemini-2.0-flash` |
| `SEED_DEMO_PASSWORD` | No | Optional override for seeded demo accounts |

### Frontend (`client/.env`)
| Variable | Required | Description |
| --- | :---: | --- |
| `VITE_API_URL` | Yes | Deployed backend API URL ending in `/api` |

---

## Demo Account Credentials

Seeded via `npm run seed` (using fictional `@connected.example.edu` addresses):

| Role | Email | Password |
| --- | --- | --- |
| **Marketing** (full access) | `marketing@connected.example.edu` | `Connected#Edmo2026!` |
| **Admissions Advisor** (restricted — HTTP 403) | `advisor@connected.example.edu` | `Connected#Edmo2026!` |

---

## Testing Instructions & Results

Run both backend and frontend test suites (isolated in-memory MongoDB; **no real API keys or live DB required**):

```bash
npm test
# or individually:
npm run test:server
npm run test:client
```

### Verified Test Results

- **Backend (`server/`)**: **3/3 test files passed — 19/19 tests passed** (`Vitest` + `Supertest` + `mongodb-memory-server`):
  - `tests/compliance.test.js` — 10/10 passed (Google Search 30/31 headline, 90/91 description, admission guarantees, employment/outcome guarantees, legitimate academic copy allowed, missing/optional/required/pre-checked email consent).
  - `tests/rbac-auth.test.js` — 4/4 passed (unauthenticated HTTP 401, login without `passwordHash` exposure, `MARKETING` access, `ADMISSIONS_ADVISOR` HTTP 403 across all restricted endpoints).
  - `tests/workflow.test.js` — 5/5 passed (budget over-allocation gate, compliance failure blocks approval & ignores client tampering, unapproved assets block launch, editing approved asset revokes approval & sets `NEEDS_REVIEW`, full launch succeeds once, duplicate launch returns HTTP 409, immutable audit logs persisted).
- **Frontend (`client/`)**: **1/1 test file passed — 2/2 tests passed** (`Vitest` + `React Testing Library`):
  - `src/test/App.test.jsx` — Login branding, empty validation, demo email fill, password visibility toggle, and HTTP 403 Admissions Advisor restricted screen.
- **Frontend Production Build**: `npm --prefix client run build` succeeded cleanly (`dist/` generated).

> Note: When running backend tests on a machine with a local MongoDB binary instead of downloading one, you can set `MONGOMS_SYSTEM_BINARY` and `MONGOMS_VERSION`, or set `TEST_MONGODB_URI` to an isolated test database URI.

---

## Deployment

- **Backend (Render)**: Blueprint provided in `render.yaml` (`rootDir: server`, `buildCommand: npm install`, `startCommand: npm start`, `healthCheckPath: /api/health`).
- **Frontend (Vercel)**: SPA rewrite config provided in `client/vercel.json`. Set Root Directory to `client` and configure `VITE_API_URL` to your Render backend URL + `/api`.
- **Database (MongoDB Atlas)**: Provision a cluster, configure network access, and paste the connection string into `MONGODB_URI`.

**Live Deployment URLs**: _Pending deployment credentials/verification._

---

## Screenshots

_Add screenshots after deployment verification (Login, Overview, Campaign Planner, Draft Studio, Compliance Center, Launch Center, Audit Logs)._

---

## Key Technical Decisions

1. **Deterministic Backend Recalculation**: Frontend shows live estimates for UX, while the backend independently recalculates channel totals, caps, and registrations before approving any plan.
2. **Atomic Conditional Launch + Unique `LaunchRecord`**: Instead of relying solely on multi-document transactions (which require replica sets), launch uses an atomic `findOneAndUpdate` status guard plus a unique database index on `LaunchRecord.campaignId` with safe rollback on error.
3. **Word/Boundary-Safe Compliance Regex**: Uses normalized text and `(?:^|\s)...(?=$|\s)` boundaries so phrases like `"100% admission"` match reliably while legitimate phrases like `"admission requirements"` or `"job market insights"` are never falsely blocked.
4. **Offline-First `TextGenerator` Abstraction**: Ensures 100% core reliability without paid LLM keys while making `GeminiGenerator` plug-and-play with automatic fallback.
5. **Immutable Audit Logs**: Strictly `GET`-only API routes, `immutable: true` Mongoose schema fields, and server-generated timestamps prevent tampering.

---

## Known Limitations

- Campaign launch is **simulated** — no live integrations with Meta, LinkedIn, or Google Ads APIs.
- Dashboard analytics reflect planning allocations and assumption-based registration estimates rather than live ad-spend telemetry.
- Demo user passwords should be rotated via `SEED_DEMO_PASSWORD` before sharing publicly.
- Natural-language brief extraction uses deterministic pattern matching rather than an external LLM.

---

## What I Would Build Next

- Multi-approver sign-off workflows (e.g., Marketing Manager + Legal/Compliance Reviewer).
- Live webhook/ad-platform adapters behind a `ChannelPublisher` interface for real campaign syncing.
- Refresh-token rotation with HttpOnly cookies and MFA support.
- Exportable PDF/CSV audit and launch readiness reports.
- End-to-end Playwright browser tests running in GitHub Actions CI.

---

## AI Coding Tool Disclosure

AI coding tools, including **Google Antigravity**, were used to assist with scaffolding, code generation, and documentation during development. All architecture decisions, business logic, compliance rules, automated tests, and security controls were reviewed and verified by the developer.
