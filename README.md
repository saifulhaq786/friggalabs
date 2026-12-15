# OpsLedger — Incident & Runbook Operations Workspace

**OpsLedger** is a full-stack **MERN** (`MongoDB`, `Express.js`, `React.js`, `Node.js`) operations workspace designed for small engineering and DevOps teams to track service health, declare and triage incidents through a strict audit lifecycle, execute linked Markdown recovery runbooks, and record postmortem action items and reliability metrics (including MTTR).

---

## Table of Contents

1. [Project Overview & Problem Solved](#1-project-overview--problem-solved)
2. [Features & Functionality](#2-features--functionality)
3. [Technologies Used](#3-technologies-used)
4. [Application Architecture](#4-application-architecture)
5. [Setup & Installation Instructions](#5-setup--installation-instructions)
6. [Instructions to Run & Test](#6-instructions-to-run--test)
7. [Screenshots & Demonstration](#7-screenshots--demonstration)
8. [AI Development Experience (Code0)](#8-ai-development-experience-code0)
9. [Specific Code0 Tasks & Independent Verification](#9-specific-code0-tasks--independent-verification)
10. [Known Limitations & Future Improvements](#10-known-limitations--future-improvements)

---

## 1. Project Overview & Problem Solved

During production incidents, small teams frequently lose critical operational context across scattered chat threads: which services are impacted, what steps have already been tried, which recovery runbook applies, and what follow-up actions came out of the outage.

**OpsLedger** consolidates those workflows into one application:
- A **Service Catalog** tracks microservice ownership, tiers, environments, and current health (`operational`, `degraded`, `outage`).
- An **Incident Triage Console** enforces valid status transitions (`open → investigating → mitigated → resolved`), records an immutable chronological audit timeline, and calculates **Mean Time to Resolution (MTTR)** from actual resolved timestamps.
- A **Runbook Library** stores reusable GitHub-Flavored Markdown (`- [ ]` checklist) procedures that operators can run interactively inside an incident and log back to the incident timeline.

---

## 2. Features & Functionality

- **Operations Overview Dashboard (`/`)**
  - KPI cards for active incidents, active `SEV1/SEV2` incidents, impacted services (`degraded` / `outage`), and `MTTR` across resolved incidents.
  - Prioritized active incidents queue (`severity` ascending, `startedAt` descending) and Service Health Pulse strip.
  - Quick **Declare Incident** modal with optional automatic service health update (`updateServiceHealth`).
- **Incident Management & Triage (`/incidents`, `/incidents/:id`)**
  - URL-synced search and multi-filter bar (250ms debounced text query, CSV multi-status/severity filters, service filter, sort order).
  - Sequential human-readable keys (`INC-101`, `INC-102`, ...) backed by an atomic MongoDB `Counter`.
  - Strict state machine (`open → investigating → mitigated → resolved`, plus controlled regression/reopen paths) with automatic `mitigatedAt` / `resolvedAt` bookkeeping and timeline audit entries.
  - Chronological timeline supporting operator notes, status-change audit logs, and runbook application logs.
  - Structured postmortem editor (`rootCause` + `actionItems` with `text`, `owner`, `done` state).
  - Slide-over / sticky **Runbook Drawer** with searchable picker, interactive per-incident checklist persisted in `localStorage`, **Copy Checklist**, and **Log Runbook Applied**.
- **Services Catalog (`/services`)**
  - Filterable grid by health status, tier, environment, and search query, showing live open incident and runbook counts.
  - Service Inspector drawer listing active incidents and linked runbooks.
  - Two-stage safe-delete guard: blocks deletion (`409 SERVICE_HAS_ACTIVE_INCIDENTS`) if active incidents exist, and requires explicit `?cascade=true` confirmation (`409 SERVICE_HAS_RESOLVED_INCIDENTS`) to delete resolved history while unlinking runbooks (`serviceId = null`).
- **Runbooks Library (`/runbooks`)**
  - Filter by service (including `Global / Unassigned`), category, dynamic tag chips (`meta.availableTags`), and search text.
  - XSS-safe Markdown preview (`react-markdown` + `remark-gfm`), interactive Checklist Mode, Copy Checklist, **Mark Verified Today** (`lastVerifiedAt`), and split Write/Preview editor.

---

## 3. Technologies Used

| Layer | Technology |
|---|---|
| **Runtime** | Node.js `v23.9.0` (ES Modules) |
| **Backend Framework** | Express.js `^4.21.2`, `helmet`, `cors`, `morgan` |
| **Database & ODM** | MongoDB `v8.0.4`, Mongoose `^8.9.5` |
| **Validation** | Zod `^3.24.2` |
| **Frontend** | React `^18.3.1`, Vite `^6.0.6`, React Router `^6.28.1`, `lucide-react`, `react-markdown` + `remark-gfm` |
| **Styling** | CSS Custom Properties (`tokens.css`) + CSS Modules (`*.module.css`) |
| **Testing** | Vitest `^2.1.8`, Supertest `^7.0.0`, React Testing Library `^16.1.0`, `jsdom` |
| **Dev Tooling** | `concurrently`, `node --watch`, Code0 (`frigga.code0`) VS Code Extension |

---

## 4. Application Architecture

### High-Level Architecture

```text
React 18 + Vite (:5173)
  │  /api/* proxy -> http://127.0.0.1:5050
  ▼
Express.js API (:5050)
  ├── Helmet / CORS / JSON parser / Morgan
  ├── Zod validate() middleware -> req.validated
  ├── Controllers (asyncHandler)
  ├── Services (domain logic, ALLOWED_TRANSITIONS, aggregations)
  ├── Mongoose Models (Counter, Service, Runbook, Incident)
  └── Centralized errorHandler ({ success: false, error: { code, message, details } })
        │
        ▼
MongoDB v8.0.4 (127.0.0.1:27017)
  ├── opsledger (development/production database)
  └── opsledger_test (isolated integration test database)
```

### Project Structure

```text
friggalabs/
├── package.json              # Root scripts: setup, dev, seed, build, start, test
├── .gitignore
├── README.md
├── docs/screenshots/         # UI captures for documentation
├── server/
│   ├── .env.example
│   ├── vitest.config.js
│   ├── src/
│   │   ├── app.js            # Pure Express app export (serves client/dist in production)
│   │   ├── server.js         # Env validation, DB connect, HTTP server + graceful shutdown
│   │   ├── config/           # constants.js, env.js, db.js
│   │   ├── models/           # Counter.js, Service.js, Runbook.js, Incident.js
│   │   ├── validators/       # common.js, serviceValidator.js, runbookValidator.js, incidentValidator.js
│   │   ├── middleware/       # asyncHandler.js, validate.js, errorHandler.js
│   │   ├── services/         # serviceService.js, runbookService.js, incidentService.js, analyticsService.js
│   │   ├── controllers/      # health, service, runbook, incident, analytics controllers
│   │   ├── routes/           # index.js + domain route modules
│   │   ├── utils/            # AppError.js, slugify.js, regex.js, queryHelpers.js
│   │   └── seed/             # seedData.js, seed.js
│   └── tests/                # setup.js, health.test.js, services.test.js, runbooks.test.js, incidents.test.js, analytics.test.js
└── client/
    ├── index.html
    ├── vite.config.js        # Dev proxy (:5173 -> :5050) + Vitest jsdom config
    └── src/
        ├── api/              # client.js (ApiError), analytics.js, services.js, runbooks.js, incidents.js
        ├── context/          # ToastContext.jsx
        ├── hooks/            # useAsyncResource.js, useDebounce.js, useChecklistState.js
        ├── utils/            # formatters.js, incidentRules.js, markdownChecklist.js
        ├── styles/           # tokens.css, global.css, markdown.css
        ├── components/       # layout/, common/, incidents/, services/, runbooks/
        ├── pages/            # DashboardPage, IncidentsPage, IncidentDetailPage, ServicesPage, RunbooksPage, NotFoundPage
        ├── test/setup.js     # RTL + jsdom <dialog> polyfill
        └── __tests__/        # StatusBadge, IncidentFilters, DeclareIncidentModal, IncidentTriage, ServiceDeleteDialog
```

### Key API Endpoints (`/api`)

- `GET /api/health` — Database connectivity check (`200` connected, `503 DB_UNAVAILABLE` if down)
- `GET /api/analytics/summary` — Active incident totals, `SEV1/SEV2` count, impacted services, and `mttrMinutes` (`null` when 0 resolved)
- `GET/POST /api/services`, `GET/PATCH/DELETE /api/services/:id` — Service CRUD, nested active incidents & runbooks on `:id`, and dual `409` delete protection (`?cascade=true` for resolved history only)
- `GET/POST /api/runbooks`, `GET/PATCH/DELETE /api/runbooks/:id` — Runbook CRUD, `serviceId=null` global filter, `meta.availableTags`, and incident unlink on delete
- `GET/POST /api/incidents`, `GET/PATCH/DELETE /api/incidents/:id` — Paginated filtering (`status`, `severity`, `serviceId`, `q`, `sort`), metadata/postmortem updates (`status` rejected via `400 USE_STATUS_ENDPOINT`)
- `PATCH /api/incidents/:id/status` — Enforces `ALLOWED_TRANSITIONS`, updates `mitigatedAt` / `resolvedAt`, optionally updates `Service.healthStatus`, appends `status_change` entry
- `POST /api/incidents/:id/timeline` — Appends `note` or `runbook_applied` timeline events

### Data Model & Incident State Machine

- **`Counter` (`counters`)**: Atomic `$inc` sequence generating sequential keys (`INC-101`, `INC-102`, ...).
- **`Service` (`services`)**: `name`, unique `slug`, `owner`, `tier` (`critical | high | medium | low`), `environment` (`production | staging | development`), `healthStatus` (`operational | degraded | outage`), `description`.
- **`Runbook` (`runbooks`)**: `title`, unique `slug`, `category`, optional `serviceId` ref `Service` (`null` for global), normalized `tags`, `stepsMarkdown`, `estimatedMinutes`, `lastVerifiedAt`.
- **`Incident` (`incidents`)**: `incidentKey`, `title`, `summary`, `severity` (`sev1..sev4`), `status` (`open | investigating | mitigated | resolved`), `serviceId` ref `Service`, optional `runbookId` ref `Runbook`, `assignee`, `startedAt`, `mitigatedAt`, `resolvedAt`, `rootCause`, embedded `actionItems` (`[{ text, owner, done }]`), and immutable `timeline` entries (`note | status_change | runbook_applied`).
- **Allowed Status Transitions (`PATCH /api/incidents/:id/status`)**:
  - `open` → `investigating | mitigated | resolved`
  - `investigating` → `mitigated | resolved`
  - `mitigated` → `resolved | investigating` *(regression clears `mitigatedAt`)*
  - `resolved` → `investigating` *(reopen clears `resolvedAt`)*
  - Self-transitions and disallowed jumps return `409 INVALID_STATUS_TRANSITION` without mutating the timeline.

---

## 5. Setup & Installation Instructions

### Prerequisites
- Node.js `v20+` (developed/verified on `v23.9.0`) and `npm`
- Local MongoDB server (`mongod` `v8.0+`) running on `127.0.0.1:27017`

### Steps

```bash
# 1. Clone the repository
git clone https://github.com/saifulhaq786/friggalabs.git
cd friggalabs

# 2. Install root, server, and client dependencies
npm install
npm run setup

# 3. Configure environment variables
cp server/.env.example server/.env
```

Default `server/.env` values:

```env
PORT=5050
MONGODB_URI=mongodb://127.0.0.1:27017/opsledger
MONGODB_URI_TEST=mongodb://127.0.0.1:27017/opsledger_test
CLIENT_ORIGIN=http://localhost:5173
NODE_ENV=development
```

*(Port `5050` avoids collisions with macOS AirPlay Receiver on port `5000`, and `127.0.0.1` avoids IPv6 `::1` delays.)*

```bash
# 4. Ensure MongoDB is running, then seed sample data (6 services, 5 runbooks, 7 incidents)
npm run seed
```

---

## 6. Instructions to Run & Test

### Development Mode (Vite `:5173` + Express `:5050`)

Run from the **repository root** (do not run `npm run dev` inside `client/`, which only starts the Vite frontend without the Express API):

```bash
npm run dev
```

- Frontend UI: `http://localhost:5173`
- Backend API: `http://127.0.0.1:5050/api/health`

### Production Build & Single-Server Run

```bash
npm run build
NODE_ENV=production npm start
```

### Automated Test Suites

```bash
# Run both backend (Vitest + Supertest against opsledger_test) and frontend (Vitest + RTL)
npm test

# Or run separately:
npm run test:server   # 5 test files, 25 integration tests (requires local mongod)
npm run test:client   # 5 test files, 15 component/workflow tests
```

- **Backend Integration (`server/tests/`)**: `health.test.js` (4), `services.test.js` (7), `runbooks.test.js` (5), `incidents.test.js` (6), `analytics.test.js` (3) — runs sequentially (`fileParallelism: false`) against isolated `opsledger_test` MongoDB without touching `opsledger`.
- **Frontend Component & Workflow (`client/src/__tests__/`)**: `StatusBadge.test.jsx` (3), `IncidentFilters.test.jsx` (2), `DeclareIncidentModal.test.jsx` (3), `IncidentTriage.test.jsx` (5), `ServiceDeleteDialog.test.jsx` (2) — runs in `jsdom` mocking `src/api/*` with a `<dialog>` polyfill.

---

## 7. Screenshots & Demonstration

> **TODO before submission:** Start `npm run dev` from the repository root, walk through the core workflows at `http://localhost:5173`, capture 4 screenshots under `docs/screenshots/`, and uncomment the image tags below (plus add any short demo recording link if recorded).

1. **Overview Dashboard (`/`)** — KPI cards, active incident queue, and Service Health Pulse
   <!-- ![Overview Dashboard](docs/screenshots/01-dashboard.png) -->
2. **Incident Triage & Runbook Drawer (`/incidents/:id`)** — status bar, timeline, `RunbookDrawer` checklist, and postmortem editor
   <!-- ![Incident Triage & Runbook Drawer](docs/screenshots/02-incident-detail.png) -->
3. **Services Catalog & Safe-Delete Guard (`/services`)** — service cards, inspector drawer, and `409` active-incident guard
   <!-- ![Services Catalog & Safe-Delete Guard](docs/screenshots/03-services.png) -->
4. **Runbooks Library (`/runbooks`)** — GFM checklist preview and split Write/Preview editor
   <!-- ![Runbooks Library](docs/screenshots/04-runbooks.png) -->

---

## 8. AI Development Experience (Code0)

> **TODO before submission:** Open this repository in VS Code with the [Code0 (`frigga.code0`)](https://marketplace.visualstudio.com/items?itemName=frigga.code0) extension enabled, perform the 4 hands-on activities below, and summarize your experience here in your own words (how Code0's Code Graph / Planned mode / visual Git assisted you and how you verified every change).

---

## 9. Specific Code0 Tasks & Independent Verification

Execute these 4 concrete activities in VS Code using **Code0 (`frigga.code0`)** and fill in your observed verification outputs before pushing to GitHub:

### Task 1 — Incident State Machine & MTTR Validation (`server/src/services/incidentService.js`, `analyticsService.js`)
- **Objective**: Use Code0 to inspect and/or extend the incident transition rules (`ALLOWED_TRANSITIONS`) and MTTR calculation (`getAnalyticsSummary`), verifying edge cases (reopening a resolved incident clears `resolvedAt`; zero resolved incidents returns `mttrMinutes: null`).
- **How Code0 helped**: *[Fill in from your Code0 session]*
- **What I independently verified**: *[Run `curl` against `PATCH /api/incidents/:id/status` for valid & invalid `409` transitions, verify `mongosh opsledger` timeline state, and run `npm run test:server`]*
- **Final outcome**: *[Summarize final verified behavior]*

### Task 2 — Incident Triage Detail & `RunbookDrawer` Workflow (`client/src/pages/IncidentDetailPage.jsx`, `client/src/components/incidents/RunbookDrawer.jsx`)
- **Objective**: Use Code0 cross-file context between `server/src/validators/incidentValidator.js` and `client/src/components/incidents/` to inspect/refine the `RunbookDrawer` checklist (`useChecklistState`) and `"Log Runbook Applied"` timeline flow.
- **How Code0 helped**: *[Fill in from your Code0 session]*
- **What I independently verified**: *[Check Chrome DevTools Network payloads for `POST /api/incidents/:id/timeline`, hard-reload persistence (`localStorage` + MongoDB), and Markdown XSS safety]*
- **Final outcome**: *[Summarize final verified behavior]*

### Task 3 — Cross-Stack Debugging: Proxy, Query Validation & `409` Safe-Delete Flow
- **Objective**: Use Code0 to trace the end-to-end flow across `client/vite.config.js` (`/api` → `127.0.0.1:5050`), `server/src/middleware/validate.js` (`req.validated`), and `client/src/components/services/ServiceDeleteDialog.jsx` (`409` active vs resolved `?cascade=true`).
- **How Code0 helped**: *[Fill in from your Code0 session]*
- **What I independently verified**: *[Test `?status=open,bogus` → `400 VALIDATION_ERROR`, deleting `Checkout API` → `409 SERVICE_HAS_ACTIVE_INCIDENTS`, and cascade-deleting a service with only resolved incidents while confirming linked runbooks survive with `serviceId: null`]*
- **Final outcome**: *[Summarize final verified behavior]*

### Task 4 — Automated Test Coverage & Regression Verification (`server/tests/`, `client/src/__tests__/`)
- **Objective**: Use Code0 to audit/expand edge-case assertions in `incidents.test.js`, `analytics.test.js`, or `IncidentTriage.test.jsx`, and verify an intentional regression mutation is caught by the test suite.
- **How Code0 helped**: *[Fill in from your Code0 session]*
- **What I independently verified**: *[Run `npm test` (`25` backend + `15` frontend tests), temporarily mutate an assertion/rule to verify failure, revert via Code0 visual Git diff, and confirm `mongosh opsledger` dev seed counts remain untouched]*
- **Final outcome**: *[Summarize final verified behavior]*

---

## 10. Known Limitations & Future Improvements

1. **No Authentication / RBAC in v1**: Operator accounts, JWT/session authentication, and role-based permissions were intentionally scoped out to keep the 72-hour implementation focused on incident lifecycle integrity, runbook workflows, and automated test coverage; timeline authors are lightweight client-stored names.
2. **Authoritative Refetch Instead of Real-Time Push**: Single-session mutations immediately refetch authoritative server data, but concurrent open browser tabs do not receive live WebSocket/SSE updates.
3. **Browser-Local Runbook Checklist Ticks**: Per-incident `- [ ]` step progress in `RunbookDrawer` is saved in `localStorage` (`opsledger:checklist:<incidentId>:<runbookId>`), whereas durable `"Log Runbook Applied"` audit entries and postmortem `actionItems` persist in MongoDB.
4. **Simulated Alert Ingestion**: There are no live webhook integrations for PagerDuty, Alertmanager, or Slack in v1; incidents are created through the UI or REST API.
5. **Local Standalone `mongod` Test Dependency**: The backend integration suite (`server/tests/`) executes sequentially (`fileParallelism: false`) against a local `opsledger_test` MongoDB database rather than spinning up an in-memory replica set, while frontend unit/workflow tests mock `src/api/*`.
