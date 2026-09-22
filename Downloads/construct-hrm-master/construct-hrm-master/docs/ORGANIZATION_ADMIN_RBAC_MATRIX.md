# ConstructHRM Organization Admin — RBAC Permission Matrix

This document defines the strict Role-Based Access Control (RBAC) matrix for tenant operations in ConstructHRM. Every API request and frontend view enforces these permission boundaries.

## Permission Codes Legend
- **`CRUD`**: Full Create, Read, Update, Delete authority.
- **`R`**: Read-only access within authorized data scope.
- **`RU`**: Read and Update / Operational execution.
- **`CR`**: Create and Read (e.g. submit requests).
- **`A`**: Approval authority.
- **`—`**: No access / 403 Forbidden.

---

## 1. Role Matrix Across the 36 Functional Domains

| # | Functional Domain | OWNER | HR_ADMIN | PAYROLL_ADMIN | PROJECT_MANAGER | SITE_MANAGER | SUPERVISOR | SAFETY_OFFICER | CONTRACTOR | EMPLOYEE | PLATFORM_ADMIN |
|---|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| 1 | **Dashboard** | Full Org | HR View | Payroll View | Project View | Site View | Crew View | Safety View | Vendor Portal | Worker Portal | Platform Ops |
| 2 | **Employees** | `CRUD` | `CRUD` | `R` (KYC masked)| `R` (Project) | `R` (Site) | `R` (Crew) | `R` (Safety) | — | `R` (Self) | — (Support only) |
| 3 | **Employee Onboarding**| `CRUD` | `CRUD` | — | `R` | `R` | `RU` (Verify)| `RU` (Safety) | — | `RU` (Self) | — |
| 4 | **Contractors** | `CRUD` | `CRUD` | `R` | `RU` | `RU` | `R` | `R` | `RU` (Own) | — | — |
| 5 | **Projects** | `CRUD` | `R` | `R` | `CRUD` (Own) | `R` (Own Site)| `R` (Own Site)| `R` | `R` (Assigned)| — | — |
| 6 | **Sites** | `CRUD` | `R` | `R` | `CRUD` (Own) | `RU` (Own) | `R` (Own) | `R` | `R` (Assigned)| — | — |
| 7 | **Locations / Geofence**| `CRUD`| `CRUD` | — | `CRUD` (Own) | `CRUD` (Own) | `R` | — | — | — | — |
| 8 | **Zones** | `CRUD` | `R` | — | `CRUD` (Own) | `CRUD` (Own) | `R` | `R` | — | — | — |
| 9 | **Work Assignments** | `CRUD` | `CRUD` | `R` | `CRUD` (Own) | `CRUD` (Own) | `R` (Crew) | — | — | `R` (Self) | — |
| 10| **Shifts** | `CRUD` | `CRUD` | `R` | `CRUD` (Own) | `CRUD` (Own) | `R` | — | — | `R` (Self) | — |
| 11| **Rosters** | `CRUD` | `CRUD` | `R` | `CRUD` (Own) | `CRUD` (Own) | `CRUD` (Crew)| — | — | `R` (Self) | — |
| 12| **Attendance** | `CRUD` | `CRUD` | `R` | `R` (Project) | `RU` (Site) | `RU` (Crew) | `R` | `R` (Own) | `CR` (Self) | — |
| 13| **Attendance Exceptions**| `CRUD`| `CRUD` | `R` | `A` (Project) | `A` (Site) | `A` (Crew) | — | — | `CR` (Self) | — |
| 14| **Permissions** | `CRUD` | `CRUD` | — | `A` (Project) | `A` (Site) | `A` (Crew) | — | — | `CR` (Self) | — |
| 15| **Leave** | `CRUD` | `CRUD` | `R` | `A` (Project) | `A` (Site) | `A` (Crew) | — | — | `CR` (Self) | — |
| 16| **Overtime** | `CRUD` | `CRUD` | `R` | `A` (Project) | `A` (Site) | `A` (Crew) | — | — | `CR` (Self) | — |
| 17| **Payroll** | `CRUD` | `CRUD` | `CRUD` | — | — | — | — | — | `R` (Self Slip)| — |
| 18| **Salary Structures** | `CRUD` | `CRUD` | `CRUD` | — | — | — | — | — | `R` (Self) | — |
| 19| **Salary Advances** | `CRUD` | `CRUD` | `CRUD` | — | — | — | — | — | `CR` (Self) | — |
| 20| **Documents** | `CRUD` | `CRUD` | `R` | `R` (Project) | `R` (Site) | `R` (Crew) | `CRUD` (Safety)| `CRUD` (Own) | `CR` (Self) | — |
| 21| **Training** | `CRUD` | `CRUD` | — | `R` | `R` | `R` | `CRUD` | — | `R` (Self) | — |
| 22| **Safety Protocols** | `CRUD` | `CRUD` | — | `R` | `RU` | `RU` | `CRUD` | `R` | `R` | — |
| 23| **Certifications** | `CRUD` | `CRUD` | — | `R` | `R` | `R` | `CRUD` | `R` (Own) | `CR` (Self) | — |
| 24| **PPE / Assets** | `CRUD` | `CRUD` | — | `R` | `RU` | `RU` | `CRUD` | — | `R` (Self) | — |
| 25| **Workforce Planning** | `CRUD` | `CRUD` | `R` | `CRUD` (Own) | `R` (Site) | — | — | — | — | — |
| 26| **Daily Muster** | `CRUD` | `CRUD` | `R` | `R` (Project) | `CRUD` (Site) | `CRUD` (Crew)| — | `R` (Own) | — | — |
| 27| **Labour Cost** | `CRUD` | `R` | `CRUD` | `R` (Own Proj)| — | — | — | — | — | — |
| 28| **Reports** | `CRUD` | `CRUD` | `CRUD` | `R` (Project) | `R` (Site) | `R` (Crew) | `R` (Safety)| `R` (Own) | — | Platform Rep |
| 29| **Notifications** | `CRUD` | `CRUD` | `CRUD` | `RU` | `RU` | `RU` | `RU` | `RU` | `RU` (Self) | System Broad |
| 30| **Organization Users** | `CRUD` | `R` | — | — | — | — | — | — | — | Platform Ops |
| 31| **Roles & Permissions**| `CRUD` | — | — | — | — | — | — | — | — | Platform Ops |
| 32| **Approval Workflows** | `CRUD` | `CRUD` | `A` | `A` | `A` | `A` | `A` | — | `CR` (Self) | — |
| 33| **Organization Settings**| `CRUD`| `RU` | — | — | — | — | — | — | — | — |
| 34| **Integrations** | `CRUD` | — | — | — | — | — | — | — | — | Platform Integr|
| 35| **Audit Logs** | `CRUD` | `R` | `R` | — | — | — | — | — | — | Platform Audit|
| 36| **Subscription / Usage**| `CRUD`| `R` | — | — | — | — | — | — | — | Full Billing |

---

## 2. Enforcement Rules

1. **Server-Side Enforcement**: All checks are executed by `TenantGuard` and `RolesGuard` in NestJS before reaching the controller handler.
2. **Scoping Rules**:
   - `OWNER` has full organization-wide scope.
   - `PROJECT_MANAGER` queries are filtered to projects where `managerId === req.user.id`.
   - `SITE_MANAGER` queries are filtered to sites where `managerId === req.user.id`.
   - `SUPERVISOR` queries are filtered to active work assignments where `supervisorId === req.user.id`.
   - `CONTRACTOR` queries are filtered to `contractorId === req.user.contractorId`.
   - `EMPLOYEE` queries are filtered to `userId === req.user.id`.
