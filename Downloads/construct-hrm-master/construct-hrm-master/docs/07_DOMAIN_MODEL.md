# 06. Domain Model

## 6.1 The backbone

Every other document in this architecture defers to this chain (see `01_PRODUCT_VISION.md` §1.3). It is the one relationship that must never be broken, denormalized away, or bypassed:

```mermaid
flowchart LR
    EMP[Employee / Contractor Worker] --> WA[Work Assignment]
    WA --> PRJ[Project]
    PRJ --> SITE[Site]
    SITE --> ZONE[Zone]
    WA --> SUP[Supervisor]
    WA --> ROS[Roster]
    ROS --> SHF[Shift]
    SHF --> ATT[Attendance]
    ATT --> EXC[Exception]
    EXC --> PERM[Permission]
    PERM --> PAY[Payroll]
    PAY --> COST[Project Labour Cost]
```

## 6.2 Architectural rules that apply to every entity below

1. **Effective dating.** Anything that can change over time for a person (assignment, supervisor, shift, salary, trade) is a row with `effective_from`/`effective_to`, never an in-place mutation of "the current value." History is queryable for any past date.
2. **Tenant isolation.** Every table below carries `organization_id`. No query is trusted to filter by it correctly by convention alone — see ADR-005 (RLS + application-layer scoping).
3. **Historical immutability of policy snapshots.** Attendance, payroll, and cost calculations store (or can reconstruct) the *policy version* that was active when the event occurred — not merely a foreign key to "the current shift rule" or "the current compliance rule" (ADR-003, ADR-006).
4. **User ≠ Employee.** A `User` is an authentication identity; an `Employee` is an HR record. They are linked, not merged — a Contractor's own portal login is a `User` with no `Employee` record at all, only a `ContractorWorker` link.
5. **Server-authoritative derived data.** Any field derivable from raw events (late minutes, worked hours, OT) is computed server-side and is never accepted as client input as truth (ADR-006).

## 6.3 Platform domain

| Entity | Key attributes | Notes |
|---|---|---|
| `organizations` | name, industry, financial_year_start, status | The tenant root. |
| `organization_members` | user_id, organization_id, roles[] | A `User` can belong to multiple organizations (e.g., a contractor working with two builders). |
| `users` | auth identity, mobile/email, mfa_status | Never merged with `employees`. |
| `branches` | organization_id, name, type (head_office/regional/site_office) | Optional structural grouping above projects. |
| `departments` | organization_id, name | Office-side grouping (HR, Finance, Procurement, Operations, Safety). |
| `audit_logs` | actor, action, entity, entity_id, before/after, reason, timestamp | Append-only. See `30_SECURITY.md`. |
| `notifications` / `announcements` | recipient, channel, payload, status | See `38_NOTIFICATION_ENGINE.md`. |

## 6.4 People domain

| Entity | Key attributes | Notes |
|---|---|---|
| `employees` | employee_code, name, photo, dob, mobile, address, joining_date, status | The HR master record. Never merged with `users`. |
| `employment_records` | employee_id, employment_type, effective_from/to | Types: Permanent, Contract, Temporary, Daily Wage, Hourly, Apprentice, Consultant. |
| `employee_profiles` | extended personal fields | Split from `employees` to keep the master record lean. |
| `emergency_contacts` | employee_id, name, relation, phone | |
| `employee_documents` | employee_id, doc_type, issue/expiry date, storage_ref, status | Metadata only — file lives in object storage (`27_DOCUMENT_MANAGEMENT.md`). |
| `employee_skills` | employee_id, skill_id, level | |
| `employee_certifications` | employee_id, certification_id, issued/expiry | Feeds Site Eligibility. |
| `employee_devices` | employee_id, device_id, trust_status | For device-based attendance policy and anomaly detection. |
| `employee_face_enrollments` | employee_id, template_ref (encrypted, opaque), status, enrolled_at | Never exposes the raw template to any role — see `15_FACE_ATTENDANCE.md`. |
| `contractors` | company_name, contact, contract_period, status | The vendor/subcontractor entity. |
| `contractor_workers` | contractor_id, name, trade, status | A contract worker — structurally parallel to `employees` but not merged with it (different lifecycle, different compliance treatment). |
| `contractor_documents` | contractor_id, doc_type, validity | Vendor registration, insurance, licences. |
| `trades` / `skills` | organization_id (or shared library), name | Electrician, Mason, Plumber, Welder, Helper, etc. |

## 6.5 Construction domain

| Entity | Key attributes | Notes |
|---|---|---|
| `projects` | code, name, client, contract, budget, pm_id, status | Status: `PLANNED → ACTIVE → ON_HOLD → COMPLETED → ARCHIVED`. |
| `project_sites` | project_id, name, address, status | A project can have multiple sites (e.g., Tower A, Tower B, Material Yard). |
| `site_locations` | project_site_id, lat, lng, radius_m, active_from/to, attendance_policy_id | **Versioned** — see 6.7; a site's geofence can change without corrupting historical attendance. |
| `site_zones` | project_site_id, name, parent_zone_id | Optional; Ground/Floor 1/Floor 2/Material Yard etc. |
| `gates` / `workplaces` | site_id, name | Finer-grained than zones where a customer wants gate-level tracking (kiosk/V3). |
| `supervisors` | employee_id, scope (site/zone/project) | A Supervisor is an Employee with a supervisory scope, not a separate person type. |
| `work_assignments` | worker_ref (employee_id \| contractor_worker_id), project_id, site_id, zone_id, trade_id, supervisor_id, shift_id, start_date, end_date, status, cost_code | The core aggregate — see `10_WORK_ASSIGNMENT.md`. Effective-dated; a worker's move from Project A to Project B creates a new row, never overwrites the old one. |
| `workforce_requirements` | project_id, site_id, trade_id, date_range, required_count | Drives Manpower Planning (`23_WORKFORCE_PLANNING.md`, V2). |

## 6.6 Scheduling domain

| Entity | Key attributes | Notes |
|---|---|---|
| `shifts` | name, type (FIXED/FLEXIBLE/OVERNIGHT/ROTATING/SPLIT/PROJECT/ON_CALL/OPEN), start, end, timezone | Template, not a person's schedule. |
| `shift_rules` | shift_id, grace_minutes, late_threshold, early_threshold, ot_threshold, rounding_rule, working_days[], weekly_off[], cross_midnight_behavior | See `11_SHIFT_ENGINE.md`. |
| `rosters` | employee/crew ref, project_id, site_id, shift_id, date, status | Status: `DRAFT → PUBLISHED → LOCKED`. The actual schedule instance — separate from the `shifts` template per brief §21. |
| `shift_swaps` / `open_shifts` | roster_id refs, requester, replacement, approval_status | V2. |

## 6.7 Attendance domain

| Entity | Key attributes | Notes |
|---|---|---|
| `attendance_sessions` | work_assignment_id, date, status | One session per worker per work-day (handles cross-midnight per shift rules). |
| `attendance_events` | session_id, type (CHECK_IN/BREAK_START/BREAK_END/CHECK_OUT), timestamp, gps_lat/lng/accuracy, geofence_result, face_verification_result, liveness_result, device_id, break_type, source (ONLINE_VERIFIED/OFFLINE_SYNCED) | Event-sourced — see ADR-006 and `13_ATTENDANCE_ENGINE.md`. Never mutated after capture; corrections are new records referencing the original, not edits. |
| `attendance_exceptions` | session_id, type, computed_minutes, detected_at | Late, early checkout, missing checkout, missed break, break overrun, OT, location mismatch, face failure, device anomaly. See `17_EXCEPTION_ENGINE.md`. |
| `site_location_policy_snapshots` | site_location_id, policy_json, effective_from/to | Captures exactly which attendance policy (GPS-only/Face-only/GPS+Face/etc.) was active when an event occurred — see architectural rule 3 above. |

## 6.8 Workflow domain

| Entity | Key attributes | Notes |
|---|---|---|
| `attendance_permissions` | exception_id, type, reason, status, decided_by | LATE, EARLY_CHECKOUT, MISSING_CHECKOUT, ATTENDANCE_CORRECTION, OVERTIME, BREAK_OVERRUN, MISSED_BREAK_EVENT. See `18_PERMISSION_ENGINE.md`. |
| `approval_requests` / `approval_actions` | subject_type, subject_id, chain_definition_id, current_level, status | Generic approval engine backing leave, permissions, OT, onboarding, (V2) expenses. See `39_WORKFLOW_ENGINE.md`. |
| `workflow_definitions` / `workflow_executions` | event_key, conditions, actions | Generic rule engine: `attendance.late → create_permission → assign_approver`, `document.expiring → notify`, etc. |

## 6.9 Leave domain

| Entity | Key attributes | Notes |
|---|---|---|
| `leave_types` | name, paid/unpaid, org-defined or statutory-floor-linked | |
| `leave_policies` | leave_type_id, accrual_rule, carry_forward_cap, expiry_rule, negative_balance_allowed | |
| `leave_balances` | employee_id, leave_type_id, available, as_of | |
| `leave_requests` | employee_id, leave_type_id, date_range, half_day_flag, reason, status | |
| `holidays` | organization_id (or site-specific), date, name | |

## 6.10 Payroll domain

| Entity | Key attributes | Notes |
|---|---|---|
| `salary_structures` / `salary_components` | name, component_type (earning/deduction), formula_ref | Formulas reference `compliance_rules` where statutory (PF/ESI/PT/TDS), never hard-coded. |
| `employee_salaries` | employee_id, structure_id, effective_from/to | |
| `overtime_records` | work_assignment_id, date, computed_minutes, approved_minutes, approval_status | Only `approved_minutes` feeds payroll. |
| `payroll_runs` | organization_id, period, status | `DRAFT → CALCULATING → CALCULATED → VALIDATION → REVIEW → APPROVED → PROCESSED → LOCKED`. |
| `payroll_items` | payroll_run_id, employee_id, component breakdown | |
| `payslips` | payroll_item_id, generated_at, storage_ref | |

## 6.11 Compliance domain

| Entity | Key attributes | Notes |
|---|---|---|
| `compliance_rules` | requirement_key, jurisdiction, regime, applicability_criteria, effective_from/to, version, value/formula, source_url, caveats, review_status | See `28_COMPLIANCE.md` and `compliance/INDIA_COMPLIANCE.md` §13 for the exact shape. |

## 6.12 Documents, Training, Assets domains

| Entity | Key attributes | Notes |
|---|---|---|
| `documents` / `document_versions` | owner_ref (employee/contractor/project), doc_type, issue/expiry, version, storage_ref | |
| `training_courses` / `training_records` | course_id, employee_id, assigned/completed_at, certification_id | V2. |
| `certifications` | name, validity_period | V2. |
| `assets` / `asset_assignments` | asset_type (helmet/shoes/vest/tools/ID/device), status, assignee | Status: `AVAILABLE → ASSIGNED → IN_USE → RETURNED → DAMAGED → RETIRED`. V2. |

## 6.13 Labour cost domain

| Entity | Key attributes | Notes |
|---|---|---|
| `labour_cost_allocations` | work_assignment_id, project_id, date, regular_amount, ot_amount, source (direct/contract) | Derived from attendance + approved OT + applicable rate; see `25_LABOUR_COST.md`. |

## 6.14 What is deliberately NOT modeled as separate parallel systems

Per brief §56 constraints: there is **one** attendance engine (not a separate office vs. construction engine — differences are policy configuration on the same entities), **one** approval engine (not six per exception type), and **one** onboarding engine (templated per worker type, not a giant universal form or N hand-built forms).

## 6.15 Offboarding Domain

| Entity | Key attributes | Notes |
|---|---|---|
| `ExitRequest` | employee_id, reason, requested_exit_date, notice_period_days, status | |
| `ExitChecklist` | exit_request_id, department, tasks_completed, clearance_status | |
| `FinalSettlement` | exit_request_id, payroll_run_id, leave_encashment_amount, recovery_amount, net_payable, status | |

## 6.16 Muster Domain

| Entity | Key attributes | Notes |
|---|---|---|
| `DailyMuster` | site_id, date, total_headcount, present_count, absent_count, late_count, status | |
| `DailyMusterSnapshot` | muster_id, generated_at, pdf_url | |

## 6.17 Asset Domain

| Entity | Key attributes | Notes |
|---|---|---|
| `AssetCategory` | name, requires_return | |
| `Asset` | category_id, identifier, status | |
| `AssetAssignment` | asset_id, worker_id, assigned_at, returned_at, condition | |
