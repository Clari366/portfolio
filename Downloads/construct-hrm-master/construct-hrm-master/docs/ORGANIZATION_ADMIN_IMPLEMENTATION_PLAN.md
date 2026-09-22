# ConstructHRM Organization Admin — Implementation Plan

**Objective:** Implement, wire, and verify the complete, production-ready Organization Admin / Owner experience for single-tenant operations (`APEX-IND`), resolving all gaps identified in `ORGANIZATION_ADMIN_GAP_REPORT.md`.

---

## 1. Backend Architecture Enhancements

### 1.1 Tenant User & Role Management APIs
In `apps/api/src/organizations/organizations.controller.ts` and `organizations.service.ts`:
- **`GET /organizations/users`**: List all members of the tenant with role, email, name, creation date, and status.
- **`POST /organizations/users`**: Invite / create a user, automatically creating the `OrganizationMember` relation with the specified role (`OWNER`, `HR_ADMIN`, `HR_MANAGER`, `PAYROLL_ADMIN`, `PROJECT_MANAGER`, `SITE_MANAGER`, `SUPERVISOR`, `SAFETY_OFFICER`, `CONTRACTOR`, `EMPLOYEE`).
- **`PATCH /organizations/users/:userId/role`**: Update an existing member's role within the organization.
- **`DELETE /organizations/users/:userId`**: Remove user's membership from the organization (with protection against deleting the last `OWNER`).

### 1.2 Live Organization Dashboard Summary API
In `apps/api/src/organizations/organizations.controller.ts` and `organizations.service.ts`:
- **`GET /organizations/dashboard/summary`**:
  - Accept query parameters: `projectId`, `siteId`, `tradeId`, `startDate`, `endDate`.
  - Return real aggregated metrics:
    - `totalWorkforce`: direct count + contractor worker count.
    - `presentToday`, `absentToday`, `onLeaveToday`.
    - `turnoutRate`: (present / total) * 100.
    - `activeProjectsCount`, `activeSitesCount`.
    - `pendingApprovalsCount`: live count from `ApprovalRequest` where `status = 'PENDING'`.
    - `approvedOvertimeHours`: live sum from `OvertimeRecord` where `status = 'APPROVED'`.
    - `monthlyPayrollAmount`: formatted amount from the most recent `PayrollRun`.
    - `labourCostMTD`: real sum of daily labour costs or salary allocations.
    - `workforceShortage`: sum of shortages from `WorkforceRequirement`.
    - `expiringDocumentsCount`: documents expiring in <= 30 days.
    - `safetyAlertsCount`: open safety non-compliances or overdue training records.
    - `attendanceTrend`: 7-day present vs absent daily count array.
    - `workforceByTrade`: array of `{ trade, count, percentage }`.
    - `recentActivity`: live stream of recent attendance punches, approvals, and onboarding updates.

### 1.3 Unified Reports Export API
In `apps/api/src/organizations/organizations.controller.ts`:
- **`GET /organizations/reports/:category`**:
  - Categories: `workforce`, `attendance`, `leave`, `overtime`, `payroll`, `labour-cost`, `compliance`.
  - Return JSON table data and CSV formatted stream for instant download.

---

## 2. Frontend Architecture Enhancements

### 2.1 Live Organization Owner Dashboard (`apps/web/src/pages/Dashboard.tsx`)
- Replace hard-coded default prop values with real live query from `/organizations/dashboard/summary`.
- Add interactive multi-filter bar:
  - Project dropdown (filtered to active projects).
  - Date Range selector.
- Connect widgets:
  - 6 Metric KPI cards with live trend badges.
  - 7-Day Attendance Stacked Chart with real daily data.
  - Workforce Distribution Donut Chart with real trade numbers.
  - Labour Cost Progress Meter.
  - Operational cards: Active Projects table, Attendance Exceptions stream, Pending Approvals card.
  - Interactive drill-down navigation: clicking any card navigates to the detailed module (`/employees`, `/attendance`, `/approvals`, `/projects`, `/payroll`).

### 2.2 Organization Settings Upgrades (`apps/web/src/pages/Settings.tsx`)
- **Fix Users & Roles Tab**:
  - Query real tenant users via `GET /organizations/users`.
  - "Invite User" modal creating real `OrganizationMember` with role selector.
  - Role badge display and Change Role modal/dropdown.
  - Remove user action with confirmation.
- **Add Subscription & Plan Usage Tab**:
  - Display plan tier badge (`GROWTH`), price per worker (₹49/mo), active workers count, max capacity meter, and status.
- **Add Integrations Tab**:
  - Biometric Kiosk Gate API Key generator.
  - SMS & WhatsApp Notifications gateway status.
  - Accounting Export (Tally Prime / Excel CSV formats).

### 2.3 Centralized Reports Hub (`apps/web/src/pages/Reports.tsx`) [NEW]
- 6 Report Categories with sub-tabs:
  1. **Workforce Directory Report**: Filter by Trade, Contractor, Employment Type, Status.
  2. **Daily & Monthly Muster Roll**: Filter by Project, Site, Month with Form D CSV export.
  3. **Leave & Attendance Exceptions**: Filter by Type, Status, Date.
  4. **Overtime & Approvals Register**: Filter by Project, Approver, Status.
  5. **Payroll & Statutory Slips**: Form T Wage Slip, EPF/ESI breakdown, Advances recovery.
  6. **Safety & Training Compliance**: Expiring licenses, PPE distribution, BOCW checklist.
- Universal controls: Search, Date Range, Filter, Pagination, CSV Export, and Print.
- Add `/reports` route in `App.tsx` and sidebar link in `Sidebar.tsx`.

---

## 3. Quality Assurance & Verification Plan

1. **Automated End-to-End Test Suite (`apps/api/test/test-org-admin.ts`)**:
   - Organization Owner login & session verification.
   - Tenant isolation & cross-tenant security test.
   - User creation and role assignment test.
   - Live dashboard summary aggregation test.
   - Reports export verification test.
   - Verification across all 36 required domains.
2. **TypeScript & Lint Verification**:
   - `npx tsc --noEmit` in `apps/api`.
   - `npx tsc -b` and `npx oxlint` in `apps/web`.
3. **Browser Verification via Chrome DevTools**:
   - Test dashboard with live data, project filters, and widget click-throughs.
   - Test user management in Settings.
   - Test Reports page navigation, category switching, and CSV export.
4. **Final Deliverables**:
   - `docs/ORGANIZATION_ADMIN_TEST_REPORT.md` recording all 36 tests with PASS status.
