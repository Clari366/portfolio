# 05. Module Catalog

Every module below maps to a backend domain folder (see `06_DOMAIN_MODEL.md` and, later, `34_API_ARCHITECTURE.md`) and, where it has enough surface area to need one, its own detailed spec document. "V" = the scope wave from `03_PRD.md` §3.5 in which it first ships.

## A. Platform

| Module | Description | Doc | V |
|---|---|---|---|
| Authentication | Login, session/JWT, MFA-ready | — (covered in `30_SECURITY.md`) | V1 |
| Organization | Company/tenant setup, branches, departments | — (covered in `06_DOMAIN_MODEL.md`) | V1 |
| Users & Roles | Membership, role assignment | `29_RBAC.md` | V1 |
| Subscription & Billing | Plans, invoicing | `46_SUBSCRIPTION_BILLING.md` | V1 (basic) |
| Audit | Immutable action log | — (covered in `30_SECURITY.md`) | V1 |
| Notifications | In-app/push/SMS/email dispatch | `38_NOTIFICATION_ENGINE.md` | V1 |

## B. People

| Module | Description | Doc | V |
|---|---|---|---|
| Employees | Master record, profile, emergency contact | `06_DOMAIN_MODEL.md` | V1 |
| Employment | Employment type, status, history | `06_DOMAIN_MODEL.md` | V1 |
| Contractors & Contract Workers | Vendor + their workers | `22_CONTRACTOR_MANAGEMENT.md` | V1 (basic), V2 (portal) |
| Trades & Skills | Trade taxonomy, skill records | `06_DOMAIN_MODEL.md` | V1 |
| Certifications | Certification records + expiry | `26_TRAINING_SAFETY.md` | V2 |
| Documents | Employee/contractor/project document metadata | `27_DOCUMENT_MANAGEMENT.md` | V1 (basic), V2 (expiry automation) |

## C. Onboarding

| Module | Description | Doc | V |
|---|---|---|---|
| Onboarding Templates | Configurable per worker type/trade/project | `08_ONBOARDING_ENGINE.md` | V1 |
| Employee/Worker Onboarding | Instance of a template, tracked to readiness | `08_ONBOARDING_ENGINE.md` | V1 |
| Face Enrollment | Biometric enrollment step | `15_FACE_ATTENDANCE.md` | V1 |
| Site Eligibility | Readiness-for-site computation | `09_PROJECT_SITE_MODEL.md` | V1 |

## D. Construction Workforce

| Module | Description | Doc | V |
|---|---|---|---|
| Projects | Project master, lifecycle | `09_PROJECT_SITE_MODEL.md` | V1 |
| Sites & Locations | Geofenced authorized locations | `09_PROJECT_SITE_MODEL.md`, `14_GPS_GEOFENCE.md` | V1 |
| Zones | Optional sub-site breakdown | `09_PROJECT_SITE_MODEL.md` | V1 (optional) |
| Work Assignments | Effective-dated employee↔project↔site↔trade↔supervisor↔shift | `10_WORK_ASSIGNMENT.md` | V1 |
| Manpower Requirements | Required workforce by trade/site/date | `23_WORKFORCE_PLANNING.md` | V2 |

## E. Scheduling

| Module | Description | Doc | V |
|---|---|---|---|
| Shift Templates & Rules | All shift types, thresholds, cross-midnight handling | `11_SHIFT_ENGINE.md` | V1 |
| Rosters | Employee/crew schedule instances | `12_ROSTER_ENGINE.md` | V1 |
| Shift Swap / Open Shift | Employee-initiated schedule changes | `12_ROSTER_ENGINE.md` | V2 |

## F. Attendance

| Module | Description | Doc | V |
|---|---|---|---|
| Attendance Sessions/Events | Event-sourced check-in/break/checkout | `13_ATTENDANCE_ENGINE.md` | V1 |
| GPS & Geofence | Location validation | `14_GPS_GEOFENCE.md` | V1 |
| Face Verification & Liveness | 1:1 biometric verification | `15_FACE_ATTENDANCE.md` | V1 |
| Lunch & Breaks | Typed, policy-configurable breaks | `16_BREAK_LUNCH_ENGINE.md` | V1 |
| Attendance History & Correction | Historical view + correction requests | `13_ATTENDANCE_ENGINE.md` | V1 |

## G. Workflow (Exceptions, Permissions, Approvals)

| Module | Description | Doc | V |
|---|---|---|---|
| Exception Engine | Automatic detection (late, early, missing checkout, etc.) | `17_EXCEPTION_ENGINE.md` | V1 |
| Permission Engine | Rule-driven auto/manager/HR approval | `18_PERMISSION_ENGINE.md` | V1 |
| Approval Center | Unified inbox across all approval types | `39_WORKFLOW_ENGINE.md` | V1 |

## H. Leave

| Module | Description | Doc | V |
|---|---|---|---|
| Leave Types & Policies | Configurable per org | `19_LEAVE_ENGINE.md` | V1 |
| Leave Balances & Requests | Accrual, carry-forward, requests | `19_LEAVE_ENGINE.md` | V1 |
| Holiday Calendar | Org/site holidays | `19_LEAVE_ENGINE.md` | V1 |

## I. Payroll

| Module | Description | Doc | V |
|---|---|---|---|
| Salary Structures & Components | Configurable earnings/deductions | `21_PAYROLL_ENGINE.md` | V1 |
| Overtime | Policy-driven, approval-gated payable OT | `20_OVERTIME_ENGINE.md` | V1 |
| Payroll Run | Full lifecycle draft→locked | `21_PAYROLL_ENGINE.md` | V1 |
| Payslips | Generation, distribution | `21_PAYROLL_ENGINE.md` | V1 |
| Final Settlement | Offboarding payout | `21_PAYROLL_ENGINE.md` | V2 |

## J. Construction Operations

| Module | Description | Doc | V |
|---|---|---|---|
| Daily Muster | Project/site daily headcount report | `24_DAILY_MUSTER.md` | V1 |
| Site Headcount | Near-real-time working/lunch/break/absent view | `13_ATTENDANCE_ENGINE.md`, `24_DAILY_MUSTER.md` | V1 |
| Manpower Planning | Required vs. assigned vs. present vs. shortage | `23_WORKFORCE_PLANNING.md` | V2 |
| Project Labour Cost | Attendance → payable time → rate → project | `25_LABOUR_COST.md` | V1 |

## K. Safety / Compliance

| Module | Description | Doc | V |
|---|---|---|---|
| Training & Certification | Assignment, completion, expiry | `26_TRAINING_SAFETY.md` | V2 |
| Safety Induction | Site-specific induction tracking | `26_TRAINING_SAFETY.md` | V2 |
| PPE / Asset Management | Issuance/return/lifecycle tracking | `26_TRAINING_SAFETY.md` | V2 |
| Compliance Rule Engine | Versioned, jurisdiction-aware statutory rules | `28_COMPLIANCE.md` | V1 (engine), ongoing (rule coverage) |

## L. Reporting

| Module | Description | Doc | V |
|---|---|---|---|
| HR/Attendance/Leave/Payroll/Project reports | Standard exportable reports | `36_WEB_UI_UX.md` (reporting IA), respective domain docs | V1 |
| Analytics dashboards | Owner/HR/PM/Supervisor dashboards | `40_ANALYTICS.md` | V1 (basic), V2 (deeper) |

## M. Advanced

| Module | Description | Doc | V |
|---|---|---|---|
| AI HR Assistant | Tool-mediated natural-language workforce queries | `41_AI_ARCHITECTURE.md` | V3 |
| Contractor Portal / Billing | Self-service + vendor settlement | `22_CONTRACTOR_MANAGEMENT.md` | V2/V3 |
| Kiosk / Biometric Device Integration | Site-gate hardware | (future doc, post-V3 scoping) | V3 |
| Accounting Integrations | Export to accounting systems | (future doc, post-V3 scoping) | V3 |
| Mobile Offline Mode | Encrypted local capture + sync | (covered conceptually in brief §42; dedicated doc in V2/V3 wave) | V2/V3 |

## Backend domain-folder mapping (locks in ADR-004's modular monolith)

```text
apps/api/src/
  auth/  organizations/  users/
  employees/  contractors/  onboarding/
  projects/  sites/  locations/  zones/  work-assignments/
  trades/  skills/  training/  certifications/
  shifts/  rosters/
  attendance/  geofence/  face/
  leave/  permissions/  overtime/
  salary/  payroll/  payslips/
  documents/  assets/  safety/
  approvals/  notifications/
  labour-cost/  reports/  analytics/
  compliance/  audit/  billing/  ai/
```

This mapping is authoritative for later API and codebase-structure documents unless a specific ADR revises it.
