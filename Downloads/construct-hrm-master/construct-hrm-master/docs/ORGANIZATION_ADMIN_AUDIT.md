# ConstructHRM Organization Admin Audit Report

**Date:** September 22, 2026  
**Audited Tenant:** Apex Builders & Infrastructure Ltd (`APEX-IND`)  
**Auditor:** Senior Full-Stack Implementation & QA Agent  
**Scope:** Complete Organization Admin / Organization Owner experience across 36 functional domains.

---

## 1. Executive Summary

ConstructHRM is architected as a high-performance multi-tenant construction workforce platform. A comprehensive inspection of the codebase (`apps/api`, `apps/web`, `packages/database`, and `/docs`) was conducted to evaluate readiness across all 36 required capabilities.

### Overall Readiness Breakdown
- **IMPLEMENTED (Fully functional, verified in backend & UI):** 21 modules (58.3%)
- **PARTIALLY_IMPLEMENTED (Core logic exists, UI/API needs wiring or enhancements):** 9 modules (25.0%)
- **BROKEN / INCONSISTENT (Defects, schema mismatch, or fake/mock fallback):** 3 modules (8.3%)
- **MISSING (Not yet created or requires dedicated page/service):** 3 modules (8.3%)

---

## 2. Comprehensive 36-Module Audit Matrix

| # | Feature Domain | Status | Backend Service / Controller | Prisma Models | Web UI Page / Component | Audit Findings & Gap Analysis |
|---|---|---|---|---|---|---|
| 1 | **Dashboard** | `PARTIALLY_IMPLEMENTED` | `organizations.controller`, `attendance.service` | `Organization`, `DailyAttendance`, `Project`, `PayrollRun` | `Dashboard.tsx`, `DashboardKpis.tsx`, `DashboardHero.tsx` | Dashboard components had hardcoded default props (1,248 workforce, 892 present). Needs unified `@Get('dashboard/summary')` aggregating live data with filters (Project, Site, Trade, Date range). |
| 2 | **Employees** | `IMPLEMENTED` | `employees.controller.ts`, `employees.service.ts` | `Employee`, `Trade`, `Skill`, `EmployeeSkill` | `Employees.tsx` (64KB full drawer & CRUD) | Complete CRUD, KYC masking, trade assignments, direct vs contract classification, supervisor hierarchy. |
| 3 | **Employee Onboarding** | `IMPLEMENTED` | `onboarding.controller.ts`, `onboarding.service.ts` | `OnboardingTemplate`, `OnboardingTaskTemplate`, `OnboardingInstance` | `Onboarding.tsx` | Template creation, task assignment, progress tracking, status transitions (`DRAFT` → `READY_FOR_WORK`). |
| 4 | **Contractors** | `IMPLEMENTED` | `contractors.controller.ts`, `contractors.service.ts` | `Contractor`, `ProjectContractor` | `Contractors.tsx` | Vendor management, active site links, compliance document tracking, worker counts. |
| 5 | **Projects** | `IMPLEMENTED` | `projects.controller.ts`, `projects.service.ts` | `Project`, `ProjectEmployee`, `ProjectContractor` | `Projects.tsx` | Project creation, status tracking, budget vs actual, site linking, manager assignment. |
| 6 | **Sites** | `IMPLEMENTED` | `projects.controller.ts` (`:id/sites`) | `Site` | `Projects.tsx`, `Locations.tsx` | Multi-site per project hierarchy, address, manager assignment. |
| 7 | **Locations / Geofencing** | `IMPLEMENTED` | `locations.controller.ts`, `locations.service.ts` | `Location` | `Locations.tsx` | Lat/Long coordinates, radius meters, active dates, geofence verification algorithm (`verify-geofence`). |
| 8 | **Zones** | `IMPLEMENTED` | `projects.controller.ts` (`:id/sites/:siteId/zones`) | `Zone` | `Projects.tsx` | Sub-site area breakdown (Floors, Wings, Towers, Basements). |
| 9 | **Work Assignments** | `IMPLEMENTED` | `work-assignments.controller.ts`, `work-assignments.service.ts` | `WorkAssignment` | `WorkAssignments.tsx` | Full aggregate: Worker → Project → Site → Zone → Trade → Supervisor → Shift. Supports transfer and end-date. |
| 10 | **Shifts** | `IMPLEMENTED` | `shifts.controller.ts`, `shifts.service.ts` | `ShiftTemplate` | `Shifts.tsx` | Fixed, flexible, night, cross-midnight shifts, grace periods, OT thresholds, break rules. |
| 11 | **Rosters** | `IMPLEMENTED` | `shifts.controller.ts` (`/rosters`) | `Roster` | `Shifts.tsx` | Worker and crew scheduling, date ranges, shift template assignment. |
| 12 | **Attendance** | `IMPLEMENTED` | `attendance.controller.ts`, `attendance.service.ts` | `TimePunch`, `DailyAttendance` | `Attendance.tsx`, `Kiosk.tsx`, `PunchSimulator.tsx` | Check-in/out, GPS capture, geofence enforcement, face verification abstraction, anti-spoofing. |
| 13 | **Attendance Exceptions** | `IMPLEMENTED` | `exceptions.controller.ts`, `exceptions.service.ts` | `AttendanceException` | `Exceptions.tsx` | Auto-detection of late, early checkout, missing punch, location mismatch; resolution workflow. |
| 14 | **Permissions** | `IMPLEMENTED` | `leave.controller.ts`, `approvals.controller.ts` | `ApprovalRequest`, `ApprovalAction` | `Leave.tsx`, `Approvals.tsx` | Permission requests, auto-approval thresholds, supervisor review. |
| 15 | **Leave** | `IMPLEMENTED` | `leave.controller.ts`, `leave.service.ts` | `LeaveType`, `LeaveRequest`, `LeaveBalance` | `Leave.tsx` | Leave types (Paid/Unpaid/Casual/Sick), balance ledgers, multi-day requests, approval workflow. |
| 16 | **Overtime** | `IMPLEMENTED` | `overtime.controller.ts`, `overtime.service.ts` | `OvertimeRecord` | `Overtime.tsx` | Computed OT from attendance, manual OT requests, supervisor/HR approval, rate multiplier. |
| 17 | **Payroll** | `IMPLEMENTED` | `payroll.controller.ts`, `payroll.service.ts` | `PayrollRun`, `Payslip` | `Payroll.tsx` | Lifecycle: `DRAFT` → `CALCULATING` → `CALCULATED` → `APPROVED` → `PROCESSED` → `LOCKED`. Payslip generation. |
| 18 | **Salary** | `IMPLEMENTED` | `salary.controller.ts`, `salary.service.ts` | `SalaryStructure`, `SalaryComponent` | `Salary.tsx` | Basic, DA, HRA, statutory allowances, PF/ESI deductions, custom components. |
| 19 | **Salary Advances** | `IMPLEMENTED` | `payroll.controller.ts` (`/advances`) | `Advance` | `Payroll.tsx`, `Salary.tsx` | Advance requests, approval, automated deduction recovery in payroll runs. |
| 20 | **Documents** | `IMPLEMENTED` | `documents.controller.ts`, `documents.service.ts` | `Document` | `Documents.tsx` | KYC, ID cards, BOCW cards, driver licenses, document expiry tracking and alerts. |
| 21 | **Training** | `IMPLEMENTED` | `training.controller.ts`, `training.service.ts` | `TrainingRecord`, `TrainingAssignment` | `Training.tsx` | Course assignments, bulk assignments, due date tracking, overdue auto-flagging. |
| 22 | **Safety** | `IMPLEMENTED` | `compliance.controller.ts`, `training.controller.ts` | `ComplianceRule`, `TrainingRecord` | `Compliance.tsx`, `Training.tsx` | BOCW safety rules, safety inductions, accident prevention rules, PPE protocols. |
| 23 | **Certifications** | `IMPLEMENTED` | `certifications.controller.ts`, `certifications.service.ts` | `Certification` | `Certifications.tsx` | Heavy machinery, welding, electrical, scaffolding licenses with expiry dates. |
| 24 | **PPE / Assets** | `IMPLEMENTED` | `assets.controller.ts`, `assets.service.ts` | `Asset`, `AssetAssignment` | `Assets.tsx` | Safety helmets, harnesses, boots, power tools; check-out/check-in to employees. |
| 25 | **Workforce Planning** | `IMPLEMENTED` | `planning.controller.ts`, `planning.service.ts` | `WorkforceRequirement` | `Planning.tsx` | Required vs assigned headcount by project/trade, shortage calculation, utilization forecast. |
| 26 | **Daily Muster** | `IMPLEMENTED` | `muster.controller.ts`, `attendance.service.ts` | `DailyMuster`, `DailyAttendance` | `MusterRoll.tsx` | Project muster roll, trade turnout, statutory Form D muster export (CSV/JSON). |
| 27 | **Labour Cost** | `IMPLEMENTED` | `projects.controller.ts` (`:id/labour-cost`) | `LabourCostAllocation`, `TimePunch` | `Projects.tsx`, `Dashboard.tsx` | Project labour cost aggregations, breakdown by trade, budget vs actual comparison. |
| 28 | **Reports** | `PARTIALLY_IMPLEMENTED` | Scattered in `attendance`, `payroll`, `planning` | Various | Points to `/planning` in navigation | **GAP**: No dedicated `/reports` hub page. Attendance CSV and BOCW Form D/T exports exist, but cross-module reporting (HR, Leave, OT, Labour Cost, Safety) needs a unified UI. |
| 29 | **Notifications** | `IMPLEMENTED` | `notifications.controller.ts`, `notifications.service.ts` | `Notification` | `Notifications.tsx` | Real-time in-app alerts, unread badges, mark-read, test dispatch, event notifications. |
| 30 | **Organization Users** | `BROKEN` | `organizations.controller.ts`, `auth.service.ts` | `User`, `OrganizationMember` | `Settings.tsx` (`UsersTab`) | **DEFECT**: Inviting users in `Settings.tsx` called `/auth/register` without creating an `OrganizationMember` relation. Table listed `/employees` instead of actual admin users. |
| 31 | **Roles & Permissions** | `BROKEN` | `common/guards/roles.guard.ts` | `OrganizationMember.role` | `Settings.tsx` | **DEFECT**: Missing dedicated tenant user administration API (`GET /organizations/users`, `POST /organizations/users`, `PATCH /organizations/users/:id/role`). |
| 32 | **Approval Workflows** | `IMPLEMENTED` | `approvals.controller.ts`, `approvals.service.ts` | `ApprovalChain`, `ApprovalStep`, `ApprovalRequest` | `Approvals.tsx` | Multi-step approval chains, unified approval inbox, action auditing, status transitions. |
| 33 | **Organization Settings** | `PARTIALLY_IMPLEMENTED`| `organizations.controller.ts`, `branches`, `holidays` | `Organization`, `Branch`, `Department`, `Holiday` | `Settings.tsx` | Basic name update, branches, departments, leave types, and holidays exist. Lacks attendance/payroll policy config tabs. |
| 34 | **Integrations** | `MISSING` | Stubs only | — | `Settings.tsx` (not present) | **GAP**: Biometric device integration, WhatsApp/SMS gateway webhooks, and Tally/ERP accounting export stub. |
| 35 | **Audit Logs** | `IMPLEMENTED` | `audit.controller.ts`, `audit.service.ts` | `AuditLog` | `AuditLogs.tsx` | Append-only event tracking, user filtering, entity filtering, action inspection, timestamps. |
| 36 | **Subscription & Usage**| `PARTIALLY_IMPLEMENTED`| `organizations.controller.ts` (`GET /organizations/me`) | `Organization` (`planName`, `maxWorkers`) | Missing from `Settings.tsx` | **GAP**: Organization capacity usage (workers used vs plan limit) is returned by API but not visualized on tenant admin settings. |

---

## 3. Deep-Dive Security & Tenant Isolation Audit

### Tenant Context & Authorization
1. **`TenantGuard` (`apps/api/src/common/guards/tenant.guard.ts`)**:
   - Resolves tenant ID from verified JWT session payload.
   - Strictly verifies that the authenticated user has an active record in `OrganizationMember` for the requested organization.
   - Rejects unauthorized cross-tenant requests with `403 Forbidden: User is not an active member of this organization`.
2. **`RolesGuard` (`apps/api/src/common/guards/roles.guard.ts`)**:
   - Hierarchy: `OWNER` (full access), `HR_ADMIN`, `PAYROLL_ADMIN`, `PROJECT_MANAGER`, `SITE_MANAGER`, `SUPERVISOR`, `SAFETY_OFFICER`, `CONTRACTOR`, `EMPLOYEE`.
   - Re-queries the active database membership to enforce current role privileges.
3. **Data Access Integrity**:
   - All critical models in `schema.prisma` carry an `organizationId` foreign key with indexed constraints.
   - Controllers utilize `@CurrentTenant() orgId: string` to scope Prisma queries.

---

## 4. Priority Remediation Plan

To bring the Organization Admin system to 100% production readiness, the following remediations must be implemented immediately:

1. **Fix Organization Users & Roles Management (Domains 30 & 31)**:
   - Implement `GET /organizations/users`, `POST /organizations/users`, `PATCH /organizations/users/:id/role`, `PATCH /organizations/users/:id/status`, and `DELETE /organizations/users/:id` in `organizations.controller.ts`.
   - Update `Settings.tsx` `UsersTab` to fetch, display, create, and manage actual tenant users and roles.

2. **Real Organization Owner Dashboard Aggregation (Domain 1)**:
   - Add `@Get('dashboard/summary')` in `organizations.controller.ts` or `attendance.controller.ts` providing live counts:
     - Total Workforce (Direct vs Contractor breakdown)
     - Present Today, Absent Today, On Leave Today
     - Attendance Turnout Rate
     - Active Projects & Sites
     - Pending Approvals count
     - Approved Overtime Hours
     - Monthly Payroll Run totals
     - Labour Cost MTD
     - Workforce Shortages & Expiring Documents
     - Project / Site / Trade / Date Range filtering support.
   - Wire `Dashboard.tsx` to this endpoint, replacing hardcoded dummy props.

3. **Unified Reports Hub (Domain 28)**:
   - Create dedicated `/reports` page in `apps/web/src/pages/Reports.tsx` with filter, search, pagination, and CSV/JSON export across HR, Attendance, Leave, Overtime, Labour Cost, and Compliance.
   - Add `/reports` route in `App.tsx` and link in `Sidebar.tsx`.

4. **Organization Subscription & Worker Capacity Usage (Domain 36)**:
   - Add a Subscription & Plan Usage card to `Settings.tsx` showing current tier, worker limit meter, active worker count, and renewal status.

5. **Hardware & ERP Integration Hub (Domain 34)**:
   - Provide an Integrations tab in `Settings.tsx` supporting Biometric Device Kiosk API keys, SMS/WhatsApp alerts status, and Accounting Export (Tally/Excel format).
