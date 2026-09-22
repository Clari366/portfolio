# 04. User Roles

Roles are **platform capabilities**, not job titles — a small MSME may have one person holding several roles (e.g., the Owner is also the Payroll Admin). RBAC (`29_RBAC.md`) implements these as composable permission sets assignable per organization member, not as a rigid one-role-per-user model.

Every role below is scoped by [ADR-005](49_ARCHITECTURE_DECISIONS.md) tenant isolation: no role, however senior, can see data outside its own organization. "Data scope" below describes scoping **within** an organization.

## 4.1 Platform Super Admin

- **Responsibilities:** platform operations, tenant provisioning/suspension, subscription/billing oversight, cross-tenant support (with audited break-glass access only), platform-wide configuration (feature flags, compliance rule library curation).
- **Visible modules:** platform admin console — organizations, subscriptions, system health, compliance rule library, support tools.
- **Data scope:** cross-tenant, but every cross-tenant access is itself audit-logged with a reason code; day-to-day operation is scoped like any other admin once impersonating/support-viewing a tenant.
- **Actions:** provision/suspend organizations, manage plans, publish/version compliance rules into the shared library, view platform analytics.
- **Approval authority:** none within a tenant's business workflows.
- **Access:** web only (internal ops console), not exposed to customers.

## 4.2 Organization Owner

- **Responsibilities:** ultimate authority over the organization's configuration, users, and data; typically the company's founder/director.
- **Visible modules:** everything — full admin web (`33`-equivalent module: Admin Web IA in `36_WEB_UI_UX.md`).
- **Data scope:** entire organization.
- **Actions:** create/delete other admin users, configure organization-wide policy, view all financials and labour cost, approve at the top of any escalation chain.
- **Approval authority:** final authority on all approval workflows if escalated; typically delegates day-to-day approvals to HR/Supervisors.
- **Access:** web (primary), mobile (dashboard/approvals on the go).

## 4.3 HR Admin

- **Responsibilities:** employee master data, employment records, onboarding configuration, document management, leave policy configuration, compliance document tracking.
- **Visible modules:** People, Onboarding, Documents, Leave, Training/Safety, Reports (HR-scoped).
- **Data scope:** entire organization's people data; typically not payroll salary figures unless also granted Payroll Admin.
- **Actions:** create/edit employees and contractors, configure onboarding templates, approve onboarding readiness, manage leave policies, run HR reports.
- **Approval authority:** leave (second level, if configured), onboarding readiness sign-off, document verification.
- **Access:** web (primary), mobile (approvals, employee lookup).

## 4.4 HR Manager

- **Responsibilities:** operational HR execution under HR Admin's policy — day-to-day onboarding processing, document collection follow-up, leave request handling, training assignment.
- **Visible modules:** subset of HR Admin's modules, typically without policy-configuration screens.
- **Data scope:** entire organization or an assigned subset (e.g., specific projects), per configuration.
- **Actions:** process onboarding steps, follow up on documents, handle first-level leave approvals, assign training.
- **Approval authority:** first-level leave/permission approval where configured.
- **Access:** web (primary), mobile.

## 4.5 Payroll Admin

- **Responsibilities:** salary structures, payroll run execution, payslip generation, statutory deduction accuracy, payroll validation and lockdown.
- **Visible modules:** Payroll, Salary, Payslips, Compliance (read), Reports (payroll-scoped).
- **Data scope:** entire organization's compensation data — the most sensitive data scope in the system alongside biometric data; access itself is audit-logged.
- **Actions:** configure salary structures, open/run/validate/approve/lock payroll periods, generate payslips, resolve payroll validation errors.
- **Approval authority:** payroll approval and lock (may require a second approver depending on org configuration — see `21_PAYROLL_ENGINE.md` lifecycle).
- **Access:** web (primary); mobile view-only for approvals.

## 4.6 Finance

- **Responsibilities:** oversight of payroll cost, project labour cost, budget-vs-actual tracking, financial reporting.
- **Visible modules:** Labour Cost, Payroll (read/reporting), Reports (financial).
- **Data scope:** entire organization's cost data; typically read-only on payroll execution.
- **Actions:** view/export cost and payroll reports, flag budget variance.
- **Approval authority:** none by default; may be added to the payroll approval chain per org configuration.
- **Access:** web (primary).

## 4.7 Project Manager

- **Responsibilities:** owns one or more projects end-to-end operationally — workforce requirement planning, site setup within their projects, monitoring workforce/labour cost against budget.
- **Visible modules:** Projects (their own), Sites, Work Assignments, Workforce Planning, Daily Muster, Labour Cost, Reports (project-scoped).
- **Data scope:** projects they are assigned to (and all sites/workers/attendance under those projects); not other projects unless also an Owner/HR Admin.
- **Actions:** create/manage sites and zones under their projects, define manpower requirements, review daily muster and shortage alerts, view/approve project-scoped overtime and labour-cost-impacting exceptions.
- **Approval authority:** overtime and manpower-related approvals within their project(s), per configured chain.
- **Access:** web (primary), mobile (dashboards, approvals, muster).

## 4.8 Site Manager

- **Responsibilities:** day-to-day operational control of one or more sites — supervising Supervisors, resolving site-level attendance/exception issues, site headcount.
- **Visible modules:** Site Headcount, Attendance (site-scoped), Approval Center (site-scoped), Manpower (site-scoped).
- **Data scope:** the sites they are assigned to.
- **Actions:** view real-time site headcount, resolve attendance corrections, escalate exceptions, coordinate with contractors on-site.
- **Approval authority:** first-line approval for site-level attendance exceptions and permissions, per chain configuration.
- **Access:** web + mobile, roughly equal weight.

## 4.9 Supervisor / Foreman

- **Responsibilities:** direct, first-line oversight of a crew — the most frequent human touchpoint for attendance exceptions, leave, and OT approval.
- **Visible modules:** My Site, My Workers, Today's Attendance, Roster (their crew), Leave/Permission/OT approvals, Manpower (their crew).
- **Data scope:** only the workers/crew assigned under their supervision (current work assignments referencing them as supervisor).
- **Actions:** approve/reject late permission, early checkout, missing-checkout correction, and OT requests for their crew (per auto-approval thresholds — see `18_PERMISSION_ENGINE.md`); request replacements/shift swaps.
- **Approval authority:** first level for most attendance-exception permission types.
- **Access:** mobile (primary), web (secondary, for those with desk access).

## 4.10 Safety Officer (where applicable)

- **Responsibilities:** safety induction and training compliance, PPE issuance tracking, incident/dangerous-occurrence recording, site eligibility sign-off on safety-specific requirements.
- **Visible modules:** Training/Safety, PPE/Assets, Site Eligibility (safety-criteria subset), Documents (safety-related).
- **Data scope:** organization-wide or project/site-scoped, per configuration; typically not payroll/compensation.
- **Actions:** assign/verify training and inductions, issue PPE, record incidents, flag/block site eligibility for safety non-compliance where policy makes it blocking (not just a warning).
- **Approval authority:** safety-eligibility gate within the Eligibility Engine (brief §13).
- **Access:** mobile (primary, for site work), web (record-keeping).

## 4.11 Recruiter

- **Responsibilities:** lightweight candidate pipeline management feeding into onboarding (V2 scope per `03_PRD.md`).
- **Visible modules:** Recruitment (V2).
- **Data scope:** candidates and job openings they manage.
- **Actions:** create job openings, track candidates through screening/interview/offer, hand off to onboarding on selection.
- **Approval authority:** none typically; offer approval may route to HR Admin/Owner.
- **Access:** web (primary).

## 4.12 Contractor / Vendor

- **Responsibilities:** manages their own workers supplied to the organization's projects — worker registration, document upload, (V2) self-service portal actions.
- **Visible modules:** their own worker roster, their own workers' documents and site-assignment status; (V2) Contractor Portal for self-service.
- **Data scope:** strictly limited to their own contracted workers and the projects/sites those workers are assigned to — never other contractors' workers or the organization's direct employees' full records.
- **Actions:** (V1) provide worker data to HR/Site Manager for entry; (V2) directly add workers, upload documents, request site access, view their workers' attendance.
- **Approval authority:** none over the organization's workflows; may approve/attest their own workers' timesheets in V2 if the org configures a contractor-attestation step.
- **Access:** web portal (V2); no admin console access.

## 4.13 Employee (salaried/permanent staff, office or site-based)

- **Responsibilities:** perform their job; manage their own attendance, leave, and profile within self-service bounds.
- **Visible modules:** Home, My Shift, Attendance, Leave, Permissions, Payslips, Documents, Training, Profile, Notifications.
- **Data scope:** their own records only.
- **Actions:** check in/out, request lunch/break, submit leave, respond to permission requests requiring their input, view payslips and documents.
- **Approval authority:** none over others by default (an Employee who is also a Supervisor gets that role's authority additionally).
- **Access:** mobile (primary), web ESS (secondary, where provided).

## 4.14 Worker (site worker — skilled/semi-skilled/helper, direct or contract)

- **Responsibilities:** same self-service scope as Employee, deliberately reduced to the simplest possible surface given site conditions (gloves, helmets, sun glare, connectivity) per `01_PRODUCT_VISION.md` §1.4 principle 1.
- **Visible modules:** Home (today's site/shift), Check In, Lunch, Break, Check Out, Leave, Permissions, Payslip, Profile.
- **Data scope:** their own records only.
- **Actions:** check in/out (GPS+Face per site policy), start/end breaks, submit leave and provide a reason for late/early exceptions, view payslip.
- **Approval authority:** none.
- **Access:** mobile only. No web access is assumed for this persona in V1.

## 4.15 Role summary matrix

| Role | Primary surface | Sees payroll amounts? | Sees biometric data? | Cross-project scope? |
|---|---|---|---|---|
| Platform Super Admin | Web (internal) | No (tenant-scoped, audited) | No | Cross-tenant (audited) |
| Organization Owner | Web + Mobile | Yes | No (templates never exposed — see `15_FACE_ATTENDANCE.md`) | Yes |
| HR Admin | Web + Mobile | Limited | No | Yes |
| HR Manager | Web + Mobile | No | No | Configurable |
| Payroll Admin | Web | Yes | No | Yes |
| Finance | Web | Yes (cost only) | No | Yes |
| Project Manager | Web + Mobile | No (cost aggregates only) | No | Their projects only |
| Site Manager | Web + Mobile | No | No | Their sites only |
| Supervisor/Foreman | Mobile + Web | No | No | Their crew only |
| Safety Officer | Mobile + Web | No | No | Configurable |
| Recruiter | Web | No | No | N/A |
| Contractor/Vendor | Web (portal) | Their workers' rates only | No | Their workers only |
| Employee | Mobile + Web | Own only | No | Own only |
| Worker | Mobile | Own only | No | Own only |

No role except system-internal biometric-verification services ever has direct access to raw face templates — see `15_FACE_ATTENDANCE.md` and `30_SECURITY.md`.
