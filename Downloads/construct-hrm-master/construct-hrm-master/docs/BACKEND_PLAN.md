# Backend Engineering Plan (Provisional — see ADR-007)

This is the actionable backend build plan: what to build, in what order, in what module, with what exit criteria. It assumes the stack locked in [ADR-004](49_ARCHITECTURE_DECISIONS.md), the domain boundaries in [05_MODULE_CATALOG.md](05_MODULE_CATALOG.md), and the entities in [06_DOMAIN_MODEL.md](06_DOMAIN_MODEL.md). It will be reconciled into `32_DATABASE_DESIGN.md`, `33_DATABASE_ERD.md`, `34_API_ARCHITECTURE.md`, `35_API_SPECIFICATION.md`, and `47_IMPLEMENTATION_ROADMAP.md` once the remaining engine docs (09–28) exist in full.

## 1. Foundational architecture (applies to every phase)

**Stack:** Node.js + TypeScript + NestJS, modular monolith (`apps/api/src/<domain>/`, one Nest module per domain folder from `05_MODULE_CATALOG.md`). PostgreSQL + Prisma. Redis (cache + BullMQ queues). S3-compatible object storage for documents/payslips/images. Docker + Nginx + CI/CD.

**Cross-cutting concerns wired in before any domain module ships a real endpoint:**

| Concern | Approach |
|---|---|
| Tenant isolation | Every request resolves `organization_id` from the authenticated session/membership — **never** from a client-supplied field. A Nest interceptor injects it into a request-scoped context; Prisma middleware (or a thin repository wrapper) auto-applies `WHERE organization_id = :ctx` on every tenant-owned query; PostgreSQL RLS policies are the second, independent enforcement layer (defense in depth per ADR-005). |
| AuthN | JWT access + refresh tokens, MFA-ready session model, device binding for mobile check-in trust. |
| AuthZ | Central RBAC guard reading composable role→permission sets per `04_USER_ROLES.md`; permission checks are declarative decorators on controllers, not scattered `if` statements. |
| API envelope | Every response: `{ success, data, message, meta }`; every error: `{ success: false, error: { code, message, validation? } }`. One shared response interceptor + exception filter — no module invents its own shape. |
| Audit | A single `AuditLogInterceptor` fires on every mutating request for entities flagged auditable (per brief §41 action list), capturing actor, entity, before/after where feasible, reason where required. |
| Effective-dating | A shared `EffectiveDatedRepository` base pattern (used by Work Assignment, Employment Records, Salary, Shift Assignment) so "create a new row, close the old one's `effective_to`" is one reusable code path, not reimplemented per module. |
| Background jobs | BullMQ queues per concern: `payroll`, `notifications`, `reports`, `document-expiry-scan`, `imports`, `analytics-aggregation`. No synchronous request ever blocks on payroll calculation, payslip PDF generation, or bulk import processing. |

## 2. Module build order

The order follows the domain chain in `06_DOMAIN_MODEL.md` §6.1 — each phase can only produce correct data once the phase before it exists, because attendance needs a Work Assignment, payroll needs attendance, and labour cost needs payroll.

### Phase 0 — Platform foundation
**Modules:** `auth`, `organizations`, `users`, RBAC skeleton, `audit`, tenant-isolation infrastructure (RLS policies + Prisma middleware), notification dispatch skeleton.
**Exit criteria:** a new organization can be created, an owner can log in, invite a second admin with a scoped role, and every query is provably tenant-scoped (this phase's own security test: seed two orgs, assert zero cross-tenant leakage across every existing endpoint).

### Phase 1 — People & Construction core
**Modules:** `employees`, `contractors`, `trades`/`skills`, `documents` (metadata only), `projects`, `sites`, `locations`, `zones`, `work-assignments`, `onboarding` (template engine + eligibility engine per `08_ONBOARDING_ENGINE.md`).
**Exit criteria:** an admin can create a project → site → zone, create an employee via an onboarding template, and produce an effective-dated Work Assignment linking employee → project → site → zone → trade → supervisor. Eligibility engine returns `ELIGIBLE`/`WARNING`/`REVIEW_REQUIRED`/`BLOCKED` from configured requirements.

### Phase 2 — Scheduling & Attendance
**Modules:** `shifts`, `rosters`, `attendance`, `geofence`, `face` (verification-provider interface, not a specific vendor SDK — per brief §56 "don't couple to one biometric vendor").
**Exit criteria:** a roster can be published for a work assignment against a shift; a mobile check-in event (GPS + face-verification-result payload) produces an `attendance_event`, and the server — never the client — computes late/early/worked-minutes from the event stream and the site's policy snapshot active at that moment (ADR-006).

### Phase 3 — Workflow (Exceptions, Permissions, Leave, Overtime)
**Modules:** `permissions` (attendance exceptions + the generic approval engine per `07_WORKFLOWS.md`/`18_PERMISSION_ENGINE.md`), `leave`, `overtime`.
**Exit criteria:** a late check-in auto-creates an exception → permission request, resolves through the configured auto-approve/supervisor/HR chain, and a leave request updates balances and (once approved) the roster/attendance expectation for that day.

### Phase 4 — Payroll & Compliance
**Modules:** `salary`, `payroll`, `payslips`, `compliance` (the versioned rule engine per `28_COMPLIANCE.md`, seeded from `compliance/INDIA_COMPLIANCE.md`).
**Exit criteria:** a payroll run for a period collects attendance + leave + LOP + approved OT, resolves every statutory formula against the compliance rule **active on each event's date** (not today's rule), passes validation, and produces locked payslips. Re-running a prior period's payroll after a rule-table update must reproduce the original numbers (immutability of history).

### Phase 5 — Construction Intelligence
**Modules:** `labour-cost`, workforce-planning basics (`23_WORKFORCE_PLANNING.md`, V2), `reports`/`analytics` for Daily Muster and Site Headcount.
**Exit criteria:** project labour cost is derivable on demand from attendance + approved OT + applicable rate, broken down by direct/contract/trade; Daily Muster is exportable (PDF/Excel/CSV).

### Phase 6 — Hardening & V2 surface
**Modules:** `safety` (training/certification/PPE), deeper `documents` (expiry automation), `assets`, contractor portal endpoints, `billing` (subscription), `ai` (tool-mediated query layer per `41_AI_ARCHITECTURE.md`, strictly V3 — not started before V1/V2 are stable).
**Exit criteria:** full `42_TESTING_STRATEGY.md` critical-path E2E passes (org → project → site → employee → assignment → shift → face enrollment → GPS check-in → lunch → checkout → late permission → approval → payroll → payslip → project labour cost), plus the tenant-isolation security test suite.

## 3. Database approach (summary — full detail deferred to `32_DATABASE_DESIGN.md`/`33_DATABASE_ERD.md`)

- One Prisma schema, organized by domain via Prisma's schema-file composition or a single file with clear domain-grouped sections mirroring `06_DOMAIN_MODEL.md`.
- Every tenant-owned table: `organization_id` (indexed, FK), `created_at`, `updated_at`, and, where the entity is effective-dated, `effective_from`/`effective_to` (both indexed for range queries).
- Migrations are additive-first (expand/contract pattern) so a deploy never requires simultaneous backend+frontend cutover.
- Sensitive tables (`employee_face_enrollments`, `payroll_items`, `payslips`) get column-level encryption for the most sensitive fields (biometric template reference, bank details) in addition to at-rest disk encryption.

## 4. API approach (summary — full detail deferred to `34_API_ARCHITECTURE.md`/`35_API_SPECIFICATION.md`)

- `/api/v1/<domain>` REST resources, one controller per domain module, matching the folder list in `05_MODULE_CATALOG.md`.
- Mutating attendance/payroll endpoints are idempotent (client-generated idempotency key) because mobile clients on poor site connectivity will retry.
- Webhooks/events are not exposed externally at V1; internal domain events (via the workflow engine, `07_WORKFLOWS.md`) are sufficient until a real integration partner needs them.

## 5. What is explicitly deferred

Microservice extraction, kiosk/hardware biometric device integrations, accounting-system integrations, and the AI query layer are all deferred past V1/V2 per `03_PRD.md` scope — the backend is not built to anticipate their exact shape today, only to avoid decisions that would block them later (e.g., the `face` module is a provider-interface, not a hard-wired SDK call, precisely so a device-integration or vendor swap later doesn't touch attendance logic).
