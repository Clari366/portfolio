# Frontend Engineering Plan (Provisional — see ADR-007)

Actionable frontend build plan for both the web app and the mobile app, phased to land alongside [BACKEND_PLAN.md](BACKEND_PLAN.md)'s phases so no frontend screen is ever built against an API that doesn't exist yet. Assumes the stack in [ADR-004](49_ARCHITECTURE_DECISIONS.md) and the roles/personas in [04_USER_ROLES.md](04_USER_ROLES.md). Will be reconciled into `36_WEB_UI_UX.md` and `37_MOBILE_APP.md` once those are formally authored.

## 1. Web app (`apps/web`)

**Stack:** Next.js + TypeScript, Tailwind + shadcn/ui, TanStack Query (server state), React Hook Form + Zod (forms/validation, schemas mirroring backend DTOs).

**Folder structure** (mirrors backend domains from `05_MODULE_CATALOG.md` so a backend module and its frontend module are always found at matching names):

```text
apps/web/src/modules/
  auth/  organization/  people/  contractors/
  construction/        (projects, sites, zones)
  work-assignments/
  scheduling/           (shifts, rosters)
  attendance/           (history, corrections, site headcount)
  workflow/             (approval center, permissions)
  leave/
  payroll/              (salary, payroll runs, payslips)
  compliance/           (rule library viewer, read-mostly)
  documents/
  reports/
  settings/
```

Each module folder: `components/`, `hooks/`, `api/` (typed client calls), `schemas/` (Zod), `types/`, `pages/` (Next.js routes), `permissions/` (which roles see which actions — reads from `04_USER_ROLES.md`'s matrix, enforced client-side for UX only; the server is the real authority per every domain doc's "server-authoritative" rule, e.g. ADR-006).

**Client-side rule that must never be violated:** the web app never computes or displays a *self-calculated* late-minutes/OT/payroll figure — it renders exactly what the API returns. This mirrors ADR-006 and prevents the classic bug class where a client-side clock drifts from server time and the UI lies to the user.

**Role-based navigation (Admin Web IA):**

```text
Dashboard
People        → Employees, Contractors, Trades, Skills, Documents
Projects      → Projects, Sites, Locations, Zones, Workforce
Scheduling    → Shifts, Roster
Attendance    → Today, History, Corrections, Permissions, Overtime, Alerts
Leave
Payroll
Safety & Training      (V2)
Reports
Approvals     (Approval Center inbox, badge-counted)
Settings
```

Other web personas (HR, Payroll Admin, Project Manager, Site Manager) see a **filtered slice** of this same IA per their `04_USER_ROLES.md` data scope — this is one shell application with role-gated navigation, not five separate frontends.

**Screen inventory by phase (mirrors BACKEND_PLAN.md phases):**

| Phase | Screens |
|---|---|
| 0 | Org signup/setup wizard, login/MFA, user invite & role assignment |
| 1 | Employee list/detail/create (via onboarding template), Contractor list/detail, Project/Site/Zone CRUD + map-based geofence picker, Work Assignment create/transfer view, Onboarding readiness checklist view |
| 2 | Shift template builder, Roster calendar/grid (per `12_ROSTER_ENGINE.md`'s Mon–Sun grid pattern), Attendance timeline/session view, Site Headcount live view |
| 3 | Approval Center (unified inbox), Leave request/approval, Permission detail/approve/reject, Overtime approval |
| 4 | Salary structure builder, Payroll run wizard (period → collect → validate → review → approve → lock), Payslip viewer/download |
| 5 | Daily Muster report (with export), Project Labour Cost dashboard, Manpower Planning board (V2) |
| 6 | Training/Certification/PPE screens (V2), Document expiry queue, Contractor Portal (V2), Compliance rule library viewer (read-only, HR/Owner) |

## 2. Mobile app (`apps/mobile`, React Native + TypeScript)

Two experiences in one codebase, gated by role at login — not two separate apps, per `01_PRODUCT_VISION.md` principle of one system for direct + contract labour and one shared attendance engine.

### 2.1 Worker/Employee experience — deliberately minimal

```text
Home            → today's project/site/shift, site-verification status, face-ready status, primary Check In button
Attendance      → today's timeline (check-in, breaks, checkout), work-hours summary
Leave           → request, status, balance
Permissions     → pending items needing my input (e.g., reason for a late check-in)
Payslips        → list + PDF view
Documents       → my documents, upload where requested
Profile         → personal details (view/limited edit), face re-enrollment request
Notifications
```

Design constraint carried from `01_PRODUCT_VISION.md`: no screen requires more than a couple of taps to reach from Home. No settings, filters, or configuration surface exists in this experience at all.

### 2.2 Supervisor/Site Manager experience

```text
Dashboard       → my site(s)/crew summary
My Workers      → roster, present/late/absent/on-leave status
Roster          → view/adjust (within permission)
Approvals       → leave/permission/OT for my crew
Manpower        → required vs. present for my scope
Reports         → quick site-level exports
```

### 2.3 Shared attendance capture flow (used by both experiences where applicable)

```mermaid
flowchart TD
    OPEN[Open Check-In] --> GPS[Capture GPS + accuracy]
    GPS --> FACE[Capture face frame]
    FACE --> SUBMIT[Submit event to server]
    SUBMIT --> SERVER[Server: geofence + liveness + policy evaluation]
    SERVER -->|accepted| DONE[Event recorded, UI reflects server result]
    SERVER -->|rejected| RETRY[UI shows reason, offers retry / manual fallback per policy]
```

The client submits **raw capture data**, never a pre-computed "I am on time" claim — consistent with `BACKEND_PLAN.md` Phase 2 exit criteria and ADR-006.

### 2.4 Offline handling (design placeholder, full spec deferred to V2/V3 per `03_PRD.md`)

Capture locally when connectivity is poor → mark `OFFLINE_SYNCED` → sync when connectivity returns → server still re-validates geofence/policy against the captured (not re-submitted) timestamp/location. The mobile app never allows a user to edit a captured timestamp or location after the fact, even while offline.

## 3. Frontend/backend parallelization

Frontend work on a given phase does not need to wait for full backend implementation of that phase: once `34_API_ARCHITECTURE.md`/`35_API_SPECIFICATION.md` stubs exist for a phase (even as a contract-only OpenAPI draft), frontend can build against a mocked API layer (e.g., MSW) and swap to the real backend when it lands. This is the main lever for keeping the two plans' phases running concurrently rather than strictly sequentially.

## 4. Testing

Component/unit tests per module; Playwright-driven E2E for the same critical path named in `BACKEND_PLAN.md` Phase 6 exit criteria, run against a seeded staging environment covering both web and mobile (via React Native Testing Library + a device/simulator matrix for the mobile-specific check-in flow). Full detail deferred to `42_TESTING_STRATEGY.md`.
