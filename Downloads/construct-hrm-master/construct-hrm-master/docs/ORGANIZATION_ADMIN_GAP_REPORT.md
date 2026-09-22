# ConstructHRM Organization Admin — Gap Analysis & Remediation Report

**Date:** September 22, 2026  
**Audited Target:** Complete Organization Admin Experience (One Tenant: `APEX-IND`)

---

## 1. Identified Gaps and Deficiencies

### GAP 1: Organization Users & Roles Management Defect (Domain 30 & 31)
- **Problem**: In `Settings.tsx` (`UsersTab`), creating a user calls `POST /auth/register`. This endpoint creates a `User` in the database, but does **not** create an `OrganizationMember` relationship. As a result, the created user has no organization context or role within the tenant!
- **Secondary Problem**: The table in `UsersTab` queries `/employees` instead of listing actual tenant administrators, supervisors, and managers from `OrganizationMember`.
- **Missing Endpoints**:
  - `GET /organizations/users`: Returns all users who are members of this tenant with their role and user details.
  - `POST /organizations/users`: Invites/creates a user and automatically assigns them to `OrganizationMember` with the specified role.
  - `PATCH /organizations/users/:userId/role`: Updates a user's role in this tenant.
  - `DELETE /organizations/users/:userId`: Removes user membership from this tenant.

---

### GAP 2: Hard-Coded Metrics on Organization Owner Dashboard (Domain 1)
- **Problem**: `Dashboard.tsx` passes static mock prop values (e.g. `totalWorkforce={1248}`, `presentToday={892}`, `monthlyPayroll="₹ 48.2L"`) to `DashboardHero` and `DashboardKpis`.
- **Missing Endpoints**:
  - `GET /organizations/dashboard/summary`: A single unified, cached/performant endpoint returning real-time aggregated metrics for the tenant:
    - `totalWorkforce` (direct vs contractor count)
    - `presentToday`, `absentToday`, `onLeaveToday`
    - `turnoutRate` (%)
    - `activeProjectsCount`, `activeSitesCount`
    - `pendingApprovalsCount`
    - `approvedOvertimeHours`
    - `monthlyPayroll` (last approved/calculated run amount)
    - `labourCostMTD`
    - `workforceShortageCount`
    - `expiringDocumentsCount`
    - `safetyAlertsCount`
    - Filter support: `projectId`, `siteId`, `tradeId`, `date`.
- **Frontend Need**: `Dashboard.tsx` must fetch this live summary via `apiClient('/organizations/dashboard/summary')` and render reactive cards and filters.

---

### GAP 3: Missing Centralized Reports Hub (Domain 28)
- **Problem**: Navigation item `Reports & Analytics` currently navigates to `/planning`. There is no dedicated `/reports` page that lets an Organization Admin filter, view, and export reports across all 6 core categories (HR & Workforce, Attendance & Muster, Leave & Overtime, Payroll & Advances, Safety & Compliance, and Project Labour Cost).
- **Remediation**:
  - Implement `apps/web/src/pages/Reports.tsx` with tabs for each report category, search, date filtering, and CSV/PDF export buttons.
  - Register `/reports` route in `App.tsx` and update `Sidebar.tsx`.

---

### GAP 4: Organization Subscription & Capacity Usage Visibility (Domain 36)
- **Problem**: While `GET /organizations/me` returns `planName`, `pricingPerWorker`, and `maxWorkers`, this information is not exposed in the tenant settings UI. Admins cannot see their worker capacity limits or subscription status.
- **Remediation**: Add a Subscription & Plan Usage card to `Settings.tsx` displaying plan badge (`STARTER` / `GROWTH` / `ENTERPRISE`), active workers vs max capacity meter, and upgrade assistance link.

---

### GAP 5: Hardware & System Integrations Hub (Domain 34)
- **Problem**: Missing integration management in `Settings.tsx` for biometric attendance gates, SMS/WhatsApp notifications, and Tally/ERP accounting export.
- **Remediation**: Add an Integrations tab in `Settings.tsx` with webhook configuration, Kiosk Gate API keys, and Accounting Export settings.

---

## 2. Remediation Priority Matrix

| Priority | Task | Target Files | Impact |
|:---:|---|---|---|
| **P0** | Implement Tenant User CRUD APIs & Settings UI | `apps/api/src/organizations/*`, `apps/web/src/pages/Settings.tsx` | Fixes broken user management; enables full tenant administrative control. |
| **P0** | Implement Real Dashboard Aggregation API & Dynamic UI | `apps/api/src/organizations/*`, `apps/web/src/pages/Dashboard.tsx` | Eliminates hardcoded metrics; provides live executive command center. |
| **P1** | Build Dedicated Reports Hub Page | `apps/web/src/pages/Reports.tsx`, `apps/web/src/App.tsx`, `Sidebar.tsx` | Fulfills Domain 28 (Reports & Export across all domains). |
| **P1** | Add Subscription & Usage Card | `apps/web/src/pages/Settings.tsx` | Fulfills Domain 36 (Worker capacity & plan usage). |
| **P2** | Add Integrations Hub Tab | `apps/web/src/pages/Settings.tsx` | Fulfills Domain 34 (Hardware, SMS, and Accounting). |
