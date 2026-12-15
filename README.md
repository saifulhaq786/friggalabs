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
  - URL-synced search and multi-filter bar (250ms debounced text query and `assignee` filter, CSV multi-status/severity filters, service filter, sort order).
  - Sequential human-readable keys (`INC-101`, `INC-102`, ...) backed by an atomic MongoDB `Counter`.
  - Strict state machine (`open → investigating → mitigated → resolved`, plus controlled regression/reopen paths) with automatic `mitigatedAt` / `resolvedAt` bookkeeping and timeline audit entries.
  - Chronological timeline supporting operator notes, status-change audit logs, and runbook application logs.
  - Structured postmortem editor (`rootCause` + `actionItems` with `text`, `owner`, `done` state) and one-click **Copy Postmortem** Markdown export.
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
| **Dev Tooling** | `concurrently`, `node --watch`, [CodeZero AI IDE (`frigga.code0`)](https://marketplace.visualstudio.com/items?itemName=frigga.code0) VS Code Extension |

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
- `GET/POST /api/incidents`, `GET/PATCH/DELETE /api/incidents/:id` — Paginated filtering (`status`, `severity`, `serviceId`, `runbookId`, `assignee`, `q`, `sort`), metadata/postmortem updates (`status` rejected via `400 USE_STATUS_ENDPOINT`)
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

1. **Overview Dashboard (`/`)** — KPI cards, active incident queue, and Service Health Pulse

   ![Overview Dashboard](docs/screenshots/01-dashboard.png)

2. **Incident Triage & Runbook Drawer (`/incidents/:id`)** — status bar, audit timeline, and `RunbookDrawer` checklist

   ![Incident Triage & Runbook Drawer](docs/screenshots/02-incident-detail.png)

3. **Services Catalog (`/services`)** — service cards, active incident counts, and health/tier badges

   ![Services Catalog](docs/screenshots/03-services.png)

4. **Runbooks Library (`/runbooks`)** — tag filters, Markdown preview, and interactive recovery checklist

   ![Runbooks Library](docs/screenshots/04-runbooks.png)

---

## 8. AI Development Experience (CodeZero AI IDE / `frigga.code0`)

This section was rewritten from work actually performed in the CodeZero session on this repository. It does not describe CodeZero activities that were not run here.

### Code Graph and repository tracing

CodeZero’s file-level dependency graph was queried for `server/src` and `client/src`, and the resulting file edges were checked against direct working-tree reads. The graph showed the expected server spine from the application and routers into controllers, services, validators, models, constants, and middleware, and the client spine from `IncidentDetailPage.jsx` into the incident components and API modules. The graph also reported a coverage gap for environment-derived service addresses; the Vite `/api` proxy and Express production-serving behaviour were therefore verified by reading `client/vite.config.js` and `server/src/app.js` directly rather than inferred from the graph.

The architecture traced in this session was:

- **Server request flow:** `server/src/app.js` mounts `/api` and the centralized error handlers; `server/src/routes/index.js` mounts the domain routers; `incidentRoutes.js` applies Zod validation and `asyncHandler` before `incidentController.js`; controllers read `req.validated` and delegate domain work to `incidentService.js`; services use Mongoose models and shared constants.
- **Incident lifecycle:** `ALLOWED_TRANSITIONS` in `server/src/config/constants.js` permits `open → investigating|mitigated|resolved`, `investigating → mitigated|resolved`, `mitigated → resolved|investigating`, and `resolved → investigating`. `transitionIncidentStatus()` enforces that map, returns `409 INVALID_STATUS_TRANSITION` without mutation for disallowed moves, maintains/clears `mitigatedAt` and `resolvedAt`, appends a `status_change` timeline entry, and can update service health.
- **Timeline logging:** embedded entries use `note`, `status_change`, and `runbook_applied`. Creation seeds a `null → open` status entry and optionally a runbook entry. Manual appends accept only `note` and `runbook_applied` through the validator; direct status edits through the generic update route are rejected with `400 USE_STATUS_ENDPOINT`.
- **MTTR:** `analyticsService.js` uses one MongoDB `$facet` aggregation for status counts, active severity counts, and resolved-incident durations. Each MTTR sample clamps `resolvedAt − startedAt` at zero, the service averages those durations, converts the result to one-decimal minutes as `mttrMinutes`, and returns `null` with a zero sample size when no resolved incidents qualify.
- **Incident detail UI:** `IncidentDetailPage.jsx` loads the incident by route parameter and composes the metadata strip, `StatusTransitionBar`, summary editor, `IncidentTimeline`, `PostmortemEditor`, `RunbookDrawer`, and delete confirmation. The editor’s Copy action formats the local unsaved draft; the new Download action fetches the saved server postmortem.
- **Service safe-delete handling:** `ServiceDeleteDialog.jsx` was traced as the existing pattern for clean backend-guard surfacing. It distinguishes `SERVICE_HAS_ACTIVE_INCIDENTS` from the resolved-history cascade path, hides or relabels confirmation accordingly, and supplies only the second confirmation with `cascade=true` through `client/src/api/services.js`.
- **Error contracts:** `validate.js` maps route-parameter failures to `400 INVALID_ID`; `findByIdOrThrow()` maps a valid but missing document to `404 NOT_FOUND`; centralized server errors use `{ success: false, error: { code, message, details } }`. The export implementation reuses those paths rather than introducing a parallel error format.

### Planned-mode experience in this session

Two approved CodeZero work items are recorded in the repository history:

- `6b21197f64032c35505409c8` explained the lifecycle/timeline/MTTR logic and implemented the backend export endpoint. The implementation commit observed in `git log` is `76ab460` (`Implement export endpoint`).
- `6b211b54a25f3964b64aee7a` covered the full-stack architecture trace, Download wiring, tests, verification runs, and this README rewrite.

The second work item’s plan was submitted and approved before repository edits for that item began. Its task checkpoint commits observed in `git log` are:

- `7484d1d` — Architecture walkthrough
- `42c4a57` — Verify backend export endpoint and fix only if needed
- `7bdbb50` — Wire Download .md button in PostmortemEditor
- `e59e7d5` — Backend export integration tests
- `3309a94` — Run npm test and npm run build

The original frontend plan question attempted through the in-chat decision tool returned `Not authenticated`, so the saved-versus-draft Download assumption was recorded in the submitted plan for approval instead of being decided silently during implementation. The later user request explicitly required the Download button, removing that ambiguity for the implemented scope.

### Repository state discovered before implementation

At the start of the approved full-stack item, the backend endpoint and one backend export test already existed from the earlier approved work. The missing frontend piece was the Download action: `PostmortemEditor.jsx` had Copy and Save but no Download, and the JSON-oriented client `request()` helper could not return a Markdown blob. The implementation therefore added a dedicated download path while leaving Copy and Save unchanged.

Commit `76ab460` is broader than the export endpoint alone: its observed `--stat` output includes unrelated or previously staged changes such as incident-filter UI work, screenshots, and other client/server files. This README does not attribute all files in that commit to the export task; the export-specific files identified by direct reads were `server/src/controllers/incidentController.js`, `server/src/routes/incidentRoutes.js`, and the export portion of `server/tests/incidents.test.js`.

---

## 9. Specific CodeZero Tasks, Actual Outcomes & Independent Verification

### Task completed in this session — architecture trace

- **Files read:** `server/src/routes/incidentRoutes.js`, `server/src/services/incidentService.js`, `server/src/services/analyticsService.js`, `client/src/pages/IncidentDetailPage.jsx`, and `client/src/components/services/ServiceDeleteDialog.jsx`, plus the controller, constants, validators, middleware, models’ usage through services, API clients, Vite config, and Express app entry needed to verify the traced paths.
- **Verified behaviour:** the transition map and timestamp clearing rules; timeline creation points; the MTTR `$facet` aggregation; the incident-detail component composition; and the two-stage service-delete guard/cascade contract.
- **Outcome:** the walkthrough was presented to the user before the revised plan was submitted. Checkpoint commit: `7484d1d`.

### Task completed in this session — backend Markdown export

- **Endpoint:** `GET /api/incidents/:id/export`
- **Files:** `server/src/routes/incidentRoutes.js` registers the route with `idParamSchema` validation; `server/src/controllers/incidentController.js` loads the incident through the existing service lookup, sorts timeline entries, includes available service/runbook/root-cause/action-item/resolution sections, and sends Markdown.
- **Success contract:** HTTP `200`, `Content-Type: text/markdown`, and `Content-Disposition: attachment; filename="<incidentKey>-postmortem.md"`.
- **Error contracts:** malformed IDs return `400 INVALID_ID`; well-formed missing IDs return `404 NOT_FOUND` in the standard JSON error envelope.
- **Implementation commit:** `76ab460`.
- **Later checkpoint:** `42c4a57` recorded the endpoint re-verification for the full-stack work item. No additional backend production fix was needed from the final test run.

### Task completed in this session — frontend Download .md wiring

- **API file:** `client/src/api/incidents.js` now exports `downloadIncidentPostmortem(id, fallbackFilename)`. It fetches the export endpoint directly, parses structured JSON errors into `ApiError`, returns a blob, and prefers the filename from `Content-Disposition` before using the caller-provided fallback.
- **Editor file:** `client/src/components/incidents/PostmortemEditor.jsx` now shows **Download .md** beside **Copy Postmortem**. Download creates an object URL, clicks a temporary anchor, revokes the URL, disables itself while in flight, and shows success or failure through the toast system plus an inline error on failure.
- **Style file:** `PostmortemEditor.module.css` adds `.headerActions` for the two header actions.
- **Important semantic distinction:** Download exports the saved server postmortem and persisted timeline. Copy formats the editor’s current local draft, which may contain unsaved root-cause/action-item changes.
- **Checkpoint commit:** `7bdbb50`.

### Task completed in this session — backend integration tests

- **File:** `server/tests/incidents.test.js`
- **Coverage after this session’s edit:** the successful export test asserts the 200 status, Markdown content type, exact attachment filename, incident key/title, initial timeline message, root cause, and action item. A separate test asserts `400 INVALID_ID` for `/api/incidents/not-hex/export` and `404 NOT_FOUND` for a well-formed missing ObjectId, including `success: false` in each error body.
- **Setup note actually encountered:** `rootCause` and `actionItems` are update fields, not create fields, so the fixture creates the incident first and then PATCHes those postmortem fields before exporting.
- **Checkpoint commit:** `e59e7d5`.

### Task completed in this session — frontend component tests

- **File:** `client/src/__tests__/IncidentTriage.test.jsx`
- **Mock change:** the existing `../api/incidents.js` mock now includes `downloadIncidentPostmortem`.
- **Success test:** verifies the button renders, calls the helper with `inc-107` and `INC-107-postmortem.md`, creates/revokes the object URL, clicks the temporary anchor in jsdom-safe form, and displays `Postmortem .md downloaded`.
- **Failure test:** rejects the helper with a `404 NOT_FOUND` `ApiError`, verifies the backend message and `Download failed` toast appear, verifies no object URL is created, and verifies the button is re-enabled.
- **Test-rendering corrections actually required:** the new tests render `ToastContainer` because `ToastProvider` stores toast state but does not itself render the visible list. The failure assertion uses `findAllByText` because the message intentionally appears in both the inline field error and the toast. These were test-only corrections; the final suite passed.
- **Checkpoint commit:** `3309a94` (the test-file checkpoint recorded with the verification task).

### Verification actually run in this session

The following commands were run from the repository root after the implementation and test edits:

```bash
npm test
npm run build
```

Final observed results:

- **Server tests:** 5 test files passed, 27 tests passed:
  - `incidents.test.js`: 8
  - `services.test.js`: 7
  - `runbooks.test.js`: 5
  - `analytics.test.js`: 3
  - `health.test.js`: 4
- **Client tests:** 5 test files passed, 17 tests passed:
  - `StatusBadge.test.jsx`: 3
  - `IncidentFilters.test.jsx`: 2
  - `ServiceDeleteDialog.test.jsx`: 2
  - `DeclareIncidentModal.test.jsx`: 3
  - `IncidentTriage.test.jsx`: 7
- **Production build:** Vite `6.4.6` transformed 1,903 modules and completed successfully in 1.49 seconds, producing `dist/index.html` (0.43 kB), CSS (38.41 kB), and JavaScript (450.94 kB).

Two earlier `npm test` attempts during this verification task failed only in the newly added component tests because the toast container was not rendered and then because the expected error text matched two intentional UI locations. Those failures were corrected in the test file and the final clean runs above are the results recorded here.

### Work explicitly not performed in this session

The following template activities were **not** performed as independent live experiments in this session and are not claimed as verified observations:

- No intentional production-code regression was introduced and reverted to prove Vitest catches a deliberate failure.
- No live browser session, DevTools Network/Console inspection, hard reload, or manual downloaded-file inspection was performed by the agent in this session.
- No live `curl` request against a running development server was performed by the agent in this session; endpoint behaviour was verified through the automated integration suite.
- No direct `mongosh` inspection of the development `opsledger` database was performed by the agent in this session.

### What you should independently verify

Please perform and record these checks yourself before relying on the feature or submitting the repository:

1. Start MongoDB and the development stack from the repository root, then request a real incident export with `curl -i http://127.0.0.1:5050/api/incidents/<id>/export`; confirm the status, `text/markdown` content type, exact attachment filename, and Markdown body.
2. Repeat the live request with a malformed ID and a well-formed missing ObjectId; confirm `400 INVALID_ID` and `404 NOT_FOUND`, respectively, in the standard `{ success: false, error: { code, message } }` envelope.
3. Open an incident in the browser, edit—but do not save—the postmortem draft, and use **Download .md**; confirm the downloaded file reflects the saved server state rather than the unsaved draft. Then save the draft, download again, and confirm the saved changes appear.
4. Inspect the browser download itself: filename should be `<incidentKey>-postmortem.md`, and the content should include the incident header and chronological timeline.
5. Exercise the failure presentation in the real UI if practical (for example, download after deleting the incident through another session) and confirm the user sees a clear error toast/inline message and no misleading successful download.
6. Rerun `npm test` and `npm run build` from the repository root on your machine and compare the counts with the results recorded above: server 27, client 17, and a successful Vite build.
7. Review the Visual Git diff and commit history yourself, especially work items `6b21197f64032c35505409c8` and `6b211b54a25f3964b64aee7a`, and note that commit `76ab460` contains a broader file set than the export-specific endpoint files.
8. Confirm the development database still contains the intended seed/demo data and that backend tests continue to use the isolated `opsledger_test` database.
9. If you want the original template’s regression experiment, perform it separately: deliberately break one covered assertion or rule, run the targeted suite to observe the failure, then revert only that intentional change and rerun the suite cleanly.


---

## 10. Known Limitations & Future Improvements

1. **No Authentication / RBAC in v1**: Operator accounts, JWT/session authentication, and role-based permissions were intentionally scoped out to keep the 72-hour implementation focused on incident lifecycle integrity, runbook workflows, and automated test coverage; timeline authors are lightweight client-stored names.
2. **Authoritative Refetch Instead of Real-Time Push**: Single-session mutations immediately refetch authoritative server data, but concurrent open browser tabs do not receive live WebSocket/SSE updates.
3. **Browser-Local Runbook Checklist Ticks**: Per-incident `- [ ]` step progress in `RunbookDrawer` is saved in `localStorage` (`opsledger:checklist:<incidentId>:<runbookId>`), whereas durable `"Log Runbook Applied"` audit entries and postmortem `actionItems` persist in MongoDB.
4. **Simulated Alert Ingestion**: There are no live webhook integrations for PagerDuty, Alertmanager, or Slack in v1; incidents are created through the UI or REST API.
5. **Local Standalone `mongod` Test Dependency**: The backend integration suite (`server/tests/`) executes sequentially (`fileParallelism: false`) against a local `opsledger_test` MongoDB database rather than spinning up an in-memory replica set, while frontend unit/workflow tests mock `src/api/*`.
