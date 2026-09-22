# 03. Product Requirements Document (PRD)

## 3.1 Summary

Build a multi-tenant SaaS platform that manages the full construction-workforce lifecycle — people, projects/sites, scheduling, GPS+face attendance, exceptions/permissions, leave, overtime, payroll, contractor labour, training/safety, and project labour costing — for Indian construction MSMEs (5–500 workers). See [`01_PRODUCT_VISION.md`](01_PRODUCT_VISION.md) for why, and [`02_MARKET_RESEARCH.md`](02_MARKET_RESEARCH.md) for the competitive basis.

## 3.2 Objectives

1. Give a construction MSME owner one system that replaces the spreadsheet-plus-WhatsApp-plus-biometric-machine stack currently used to track who is where, doing what, and what they're owed.
2. Make project labour cost visible and current, not a month-end reconciliation exercise.
3. Keep the worker-facing experience trivially simple, regardless of how much configuration power the admin side has.
4. Build every statutory-adjacent calculation (wages, OT, PF/ESI, muster, wage slips) on a versioned, sourced, jurisdiction-aware rule engine rather than hard-coded assumptions, because the underlying law is demonstrably still moving (see [`compliance/INDIA_COMPLIANCE.md`](compliance/INDIA_COMPLIANCE.md)).
5. Make the system extensible into contract-labour, safety, and AI-assisted operations without re-architecting the core chain.

## 3.3 Primary personas

Full detail in [`04_USER_ROLES.md`](04_USER_ROLES.md). Summary: Platform Super Admin, Organization Owner, HR Admin/Manager, Payroll Admin, Finance, Project Manager, Site Manager, Supervisor/Foreman, Safety Officer, Recruiter, Contractor/Vendor, Employee, Worker.

## 3.4 Core domain chain (see `06_DOMAIN_MODEL.md` for full detail)

```mermaid
flowchart TD
    A[Employee / Contractor Worker] --> B[Work Assignment]
    B --> C[Project]
    C --> D[Site]
    D --> E[Zone]
    B --> F[Supervisor]
    B --> G[Roster]
    G --> H[Shift]
    H --> I[Attendance]
    I --> J[Exception]
    J --> K[Permission]
    K --> L[Payroll]
    L --> M[Project Labour Cost]
```

## 3.5 Scope

### V1 (sellable MVP)
Auth · Organization/Company setup · Users/Roles/RBAC · Employees · Contractors · Employee & Worker Onboarding (templated) · Projects · Sites · Locations/Geofences · Zones (optional) · Work Assignments · Trades · Supervisors · Shifts (all shift types) · Roster · GPS check-in/out · Face enrollment + 1:1 verification + liveness · Lunch/Breaks (multi-break, typed) · Late detection · Auto-permission engine · Early checkout / missing checkout / attendance correction · Overtime (policy-driven, approval-gated) · Leave (types, policies, balances, approvals) · Approval Center (unified inbox) · Salary structures · Payroll run lifecycle · Payslips · Project Workforce dashboard · Daily Muster (export) · Project Labour Cost · Notifications · Core Reports · Audit log.

### V2
Recruitment (lightweight) · Advanced onboarding branching · Training & Certification · Safety Induction · PPE/Asset tracking · Document expiry automation · Advanced contractor/vendor management (portal) · Advanced rosters (rotation, shift swap, open shift) · Manpower planning (required/assigned/present/shortage) · Employee expenses · Performance tracking (lightweight, role-differentiated) · Deeper compliance rule coverage (state-by-state).

### V3
AI HR/Workforce Assistant (tool-mediated, see `41_AI_ARCHITECTURE.md`) · Contractor billing / worker settlement · Site gate/kiosk hardware · Biometric device integrations · Accounting-system integrations · Mobile offline mode · Advanced workforce analytics.

### Explicit non-goals
See [`01_PRODUCT_VISION.md`](01_PRODUCT_VISION.md) §1.6.

## 3.6 Functional requirements (by domain — each has its own detailed spec doc)

| Domain | Spec doc | V1? |
|---|---|---|
| Onboarding | `08_ONBOARDING_ENGINE.md` | Yes |
| Project/Site model | `09_PROJECT_SITE_MODEL.md` | Yes |
| Work Assignment | `10_WORK_ASSIGNMENT.md` | Yes |
| Shift Engine | `11_SHIFT_ENGINE.md` | Yes |
| Roster Engine | `12_ROSTER_ENGINE.md` | Yes |
| Attendance Engine | `13_ATTENDANCE_ENGINE.md` | Yes |
| GPS/Geofence | `14_GPS_GEOFENCE.md` | Yes |
| Face Attendance | `15_FACE_ATTENDANCE.md` | Yes |
| Break/Lunch Engine | `16_BREAK_LUNCH_ENGINE.md` | Yes |
| Exception Engine | `17_EXCEPTION_ENGINE.md` | Yes |
| Permission Engine | `18_PERMISSION_ENGINE.md` | Yes |
| Leave Engine | `19_LEAVE_ENGINE.md` | Yes |
| Overtime Engine | `20_OVERTIME_ENGINE.md` | Yes |
| Payroll Engine | `21_PAYROLL_ENGINE.md` | Yes |
| Contractor Management | `22_CONTRACTOR_MANAGEMENT.md` | Partial (basic in V1, portal in V2) |
| Workforce Planning | `23_WORKFORCE_PLANNING.md` | V2 |
| Daily Muster | `24_DAILY_MUSTER.md` | Yes |
| Labour Cost | `25_LABOUR_COST.md` | Yes |
| Training/Safety | `26_TRAINING_SAFETY.md` | V2 |
| Document Management | `27_DOCUMENT_MANAGEMENT.md` | Basic in V1, expiry automation in V2 |
| Compliance | `28_COMPLIANCE.md` | Yes (engine), rule coverage grows over time |

## 3.7 Non-functional requirements

- **Multi-tenancy & isolation:** absolute tenant isolation; see ADR-005. Tenant A must never access Tenant B's data under any code path — this is a release-blocking test category (`42_TESTING_STRATEGY.md`).
- **Server-authoritative calculations:** the mobile/web client never computes or submits late minutes, worked minutes, overtime, or approved-location results as truth; the server recalculates from raw events every time (brief §37, ADR-006).
- **Availability:** target 99.5%+ for V1 (single-region), reviewed upward as customer count and criticality grow (`45_DISASTER_RECOVERY.md`).
- **Performance:** attendance check-in/out must complete (including geofence + face verification round trip) within a budget suitable for a worker standing at a site gate — target p95 well under a few seconds server-side processing, independent of network conditions which the offline design (`brief §42`, later mobile-offline doc) must tolerate.
- **Scalability:** designed for hundreds of tenants × up to 500 workers each at V1; modular monolith (ADR-004) so modules can be extracted to services later without a data-model rewrite.
- **Security:** see `30_SECURITY.md` — RBAC, encryption at rest/in transit, audited access to biometric data, rate limiting, device management.
- **Privacy:** see `31_PRIVACY.md` — built to the full DPDP Rules 2025 Stage-3 shape ahead of its 14 May 2027 mandatory date (ADR-003, compliance §10).
- **Localization:** UI must support English plus at least one major regional language at launch-readiness (specific language(s) to be confirmed with pilot customers; architecture must not hard-code English strings in business logic).
- **Auditability:** every sensitive state change is audit-logged per brief §41.
- **Offline tolerance:** mobile check-in/out must degrade gracefully on poor site connectivity without ever letting the client alter an authoritative timestamp/location after capture (brief §42).

## 3.8 Assumptions

- Customers operate primarily in India under Indian labour law, but the architecture (jurisdiction-aware compliance engine, configurable everything) does not hard-code India-only assumptions where avoidable, to leave room for future geographic expansion.
- Most V1 customers will have smartphone-carrying workers or supervisor-assisted check-in; a fully offline, hardware-kiosk-only site is a V2/V3 scenario.
- Customers already have some form of bank-transfer or cash-disbursement payroll process today; this product formalizes and calculates it, it does not introduce banking rails itself in V1.

## 3.9 Constraints

- India's labour-law framework is mid-transition (ADR-003); no compliance value may be hard-coded without a version and effective date.
- Must not couple to a single biometric SDK vendor or a single GPS/maps provider (brief §56) — both are integration points behind an internal interface.
- Must not create a single giant onboarding form or a single undifferentiated attendance engine for office vs. site workers (brief §56) — one engine, templated and configured differently per worker type/site.

## 3.10 Success metrics (directional — refine with pilot customers)

- Time from "admin creates a project" to "first worker successfully checks in on-site" (onboarding friction).
- % of attendance exceptions resolved via auto-approval vs. requiring human approval (measures rule-engine effectiveness, not just volume).
- Payroll cycle time from period close to payslip generation.
- Accuracy/variance between projected and actual project labour cost.
- Support-ticket rate related to "wrong site" / "wrong shift" / "GPS failed" (measures attendance UX quality).

## 3.11 Out of scope for this PRD

Detailed UI copy, exact statutory rule values for any specific state (these live in the versioned compliance rule data, not this document), pricing/packaging (`46_SUBSCRIPTION_BILLING.md`), and infra sizing (`43_DEVOPS.md`, `44_DEPLOYMENT.md`).
