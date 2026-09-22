# 18. Overtime Engine Specification

## 1. Architecture Overview

Overtime (OT) in the construction HRM system is fundamentally a rule-driven pipeline. It bridges the gap between raw attendance data and payable payroll components. By separating the detection of overtime from its approval and eventual payout, the system guarantees that only explicitly authorized and compliant overtime hours feed into project labour costs and worker paychecks.

The core pipeline follows a strict progression: **Detection → Potential OT → Approval → Approved OT → Payable OT**.

1. **Detection:** When an `AttendanceSession` is completed (usually via a CHECK_OUT event), the Overtime Engine compares the worker's `computed_working_minutes` against their scheduled shift duration. If the worker exceeded their scheduled hours, and the excess exceeds a configured minimum threshold, "raw" potential overtime is detected.
2. **Policy Application:** The engine identifies the active `OvertimePolicy` applicable to the worker (based on organization, employment type, and shift). It applies rounding rules, daily caps, and determines the nature of the overtime (e.g., REGULAR, HOLIDAY, WEEKLY_OFF).
3. **Approval Routing:** Overtime represents a direct cost to the project. Unless specifically auto-approved by policy, the detected OT is placed in a `PENDING_APPROVAL` state. The system leverages the generic Permission Engine (`18_PERMISSION_ENGINE.md`) and Workflow Engine (`39_WORKFLOW_ENGINE.md`) to route the request to the appropriate supervisor or project manager.
4. **Approval Action:** Approvers can approve the full amount, reduce the hours (partial approval), or reject the overtime entirely. The final approved minutes are what the system recognizes as payable.
5. **Payroll & Costing:** During a payroll run (`6.10 Payroll domain`), the engine retrieves only `APPROVED` or `PARTIALLY_APPROVED` overtime records. The `approved_ot_minutes` are multiplied by the applicable rate and multiplier to generate payroll items and allocate project labour costs (`25_LABOUR_COST.md`).

**Design Decision Justification:**
- **Server-Authoritative Calculations:** In line with ADR-006, the client application never submits "overtime hours". The server computes this strictly from the event-sourced `AttendanceEvents`. Client-supplied values are never trusted.
- **Separation of Computed vs. Approved:** Storing both `computed_ot_minutes` and `approved_ot_minutes` ensures that supervisors cannot erase the historical fact that a worker stayed late, even if they refuse to pay for it. This audit trail is critical for compliance and dispute resolution.
- **Tenant Context and Scoping:** Following architectural rule 2, all queries and operations inherently inject the authenticated session's `organization_id`. At no point is a client-provided tenant identifier trusted. RLS enforces this at the DB layer.

---

## 2. Data Model

The Overtime Engine relies on two primary entities: `OvertimePolicy` (the ruleset) and `OvertimeRecord` (the transactional fact). These tables follow the multi-tenant architectural rules defined in `06_DOMAIN_MODEL.md`.

### `overtime_policies`

Defines the rules for calculating and capping overtime. This table is effective-dated to allow policies to change over time without breaking historical calculations.

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PRIMARY KEY | Unique identifier for the policy. |
| `organization_id` | UUID | NOT NULL, FK to `organizations` | Tenant isolation key. |
| `name` | VARCHAR(255) | NOT NULL | Human-readable name (e.g., "Standard Construction OT"). |
| `ot_multiplier` | DECIMAL(4,2) | NOT NULL, DEFAULT 2.00 | The rate multiplier. Checked against statutory minimums (e.g., >= 2.0 for India). |
| `min_ot_threshold_minutes` | INT | NOT NULL, DEFAULT 30 | Minimum continuous extra minutes worked before OT accrues. |
| `daily_cap_minutes` | INT | NULL | Maximum OT minutes allowed per day. |
| `weekly_cap_minutes` | INT | NULL | Maximum OT minutes allowed per week. |
| `monthly_cap_minutes` | INT | NULL | Maximum OT minutes allowed per month. |
| `rounding_rule` | VARCHAR(50) | NOT NULL | Enum: `NONE`, `ROUND_UP_15`, `ROUND_UP_30`, `ROUND_NEAREST_15`. |
| `requires_approval` | BOOLEAN | NOT NULL, DEFAULT true | Whether OT requires manual approval by a supervisor. |
| `auto_approve_threshold_minutes` | INT | NULL | If OT <= this value, it skips manual approval. |
| `applicable_shift_types` | VARCHAR[] | NULL | Array of shift types (e.g., `FIXED`, `OVERNIGHT`) this policy applies to. |
| `applicable_employment_types` | VARCHAR[] | NULL | Array of employment types (e.g., `Contract`, `Permanent`). |
| `holiday_multiplier` | DECIMAL(4,2) | NULL | Overrides `ot_multiplier` if work occurs on a public holiday. |
| `weekly_off_multiplier` | DECIMAL(4,2) | NULL | Overrides `ot_multiplier` if work occurs on a scheduled rest day. |
| `effective_from` | DATE | NOT NULL | Start date of policy validity. |
| `effective_to` | DATE | NULL | End date of policy validity. NULL means currently active. |
| `is_active` | BOOLEAN | NOT NULL, DEFAULT true | Soft disable flag. |
| `created_at` | TIMESTAMPTZ | NOT NULL | Creation timestamp. |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Last update timestamp. |

### `overtime_records`

Represents an instance of overtime worked by an employee on a specific date.

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PRIMARY KEY | Unique identifier for the record. |
| `organization_id` | UUID | NOT NULL, FK to `organizations` | Tenant isolation key. |
| `attendance_session_id` | UUID | NOT NULL, FK to `attendance_sessions` | The source attendance session that generated this OT. |
| `work_assignment_id` | UUID | NOT NULL, FK to `work_assignments` | The assignment context under which the OT occurred. |
| `employee_id` | UUID | NOT NULL, FK to `employees` | The worker. |
| `project_id` | UUID | NOT NULL, FK to `projects` | Denormalized for fast cost querying. |
| `site_id` | UUID | NOT NULL, FK to `project_sites` | Denormalized for fast reporting. |
| `date` | DATE | NOT NULL | The logical date of the shift. |
| `overtime_policy_id` | UUID | NOT NULL, FK to `overtime_policies` | The policy version applied at the time of detection. |
| `computed_ot_minutes` | INT | NOT NULL | Raw, unrounded OT detected. |
| `rounded_ot_minutes` | INT | NOT NULL | OT minutes after applying `rounding_rule`. |
| `approved_ot_minutes` | INT | NULL | Final payable minutes. Set after approval. |
| `ot_type` | VARCHAR(50) | NOT NULL | Enum: `REGULAR`, `HOLIDAY`, `WEEKLY_OFF`, `SPECIAL`. |
| `multiplier_applied` | DECIMAL(4,2) | NOT NULL | The actual multiplier used (resolved from policy + ot_type). |
| `status` | VARCHAR(50) | NOT NULL | `DETECTED`, `PENDING_APPROVAL`, `APPROVED`, `PARTIALLY_APPROVED`, `REJECTED`, `CANCELLED`. |
| `permission_id` | UUID | NULL, FK to `attendance_permissions` | Link to the exception/permission engine. |
| `approval_request_id` | UUID | NULL, FK to `approval_requests` | Link to the Workflow Engine. |
| `approved_by` | UUID | NULL, FK to `users` | User who approved/rejected the OT. |
| `approved_at` | TIMESTAMPTZ | NULL | Timestamp of final decision. |
| `rejection_reason` | TEXT | NULL | Context if rejected or partially approved. |
| `payroll_run_id` | UUID | NULL, FK to `payroll_runs` | Links to the payroll run that consumed and paid this OT. |
| `created_at` | TIMESTAMPTZ | NOT NULL | Creation timestamp. |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Last update timestamp. |

**Design Decision Justification:** Denormalizing `project_id` and `site_id` into the `OvertimeRecord` avoids complex JOINs through `work_assignments` when running end-of-month labour cost reports by project. The `overtime_policy_id` strictly references the version of the policy active on the `date` of the event, enforcing architectural rule 3 (Historical immutability). We never update older records to match a newer policy constraint.

---

## 3. OT Detection Pipeline

Detection occurs asynchronously immediately following the closure of an `AttendanceSession` (typically triggered by a `CHECK_OUT` event).

### Algorithm

**Input:** Completed `AttendanceSession` containing `computed_working_minutes` and associated `Shift` details.

**Step 1: Calculate Net Working Minutes**
Retrieve `net_working` = `session.computed_working_minutes`. This value already accounts for deducted unpaid breaks (`13_ATTENDANCE_ENGINE.md`).

**Step 2: Calculate Scheduled Minutes**
Determine `scheduled` duration based on the shift rules:
`scheduled = shift_end - shift_start`.
(The Shift Engine handles cross-midnight logical boundaries gracefully).

**Step 3: Calculate Raw Overtime**
`raw_ot = max(0, net_working - scheduled)`

**Step 4: Threshold Evaluation**
Fetch the active `OvertimePolicy` for the worker's assignment based on their employment type and shift.
If `raw_ot < policy.min_ot_threshold_minutes`, halt execution. No OT is recorded.

**Step 5: Apply Rounding**
Apply the `policy.rounding_rule` to `raw_ot` to produce `rounded_ot`.
- Example: `raw_ot = 40`, rule = `ROUND_UP_15` -> `rounded_ot = 45`.
- Example: `raw_ot = 21`, rule = `ROUND_NEAREST_15` -> `rounded_ot = 15`.

**Step 6: Apply Daily Cap**
If `policy.daily_cap_minutes` is not null:
`rounded_ot = min(rounded_ot, policy.daily_cap_minutes)`
*Note: Weekly and monthly caps are enforced during approval, not detection.*

**Step 7: Determine OT Type**
Check the logical `date` against the calendar:
- If `date` is in `holidays`, set `ot_type = HOLIDAY`.
- If `date` matches `shift_rules.weekly_off`, set `ot_type = WEEKLY_OFF`.
- Otherwise, set `ot_type = REGULAR`.

**Step 8: Determine Multiplier**
Select the rate multiplier based on `ot_type`:
- `HOLIDAY` -> use `holiday_multiplier` (fallback to `ot_multiplier`).
- `WEEKLY_OFF` -> use `weekly_off_multiplier` (fallback to `ot_multiplier`).
- `REGULAR` -> use `ot_multiplier`.

**Step 9: Persist Record**
Create an `OvertimeRecord` with:
- `computed_ot_minutes = raw_ot`
- `rounded_ot_minutes = rounded_ot`
- `status = DETECTED`

**Step 10: Create Exception**
Create an `AttendanceException` with `type = OVERTIME`, linked to the `AttendanceSession`.

**Step 11: Trigger Workflow Engine**
Hand off to the generic Workflow Engine to initiate the approval routing (via `AttendancePermission`).

---

## 4. Approval Pipeline

Overtime is a financial liability; its approval routing is delegated to the generic Workflow Engine to allow complex, multi-tiered approvals.

```mermaid
flowchart TD
    A[OT Detected at Checkout] --> B{Pre-Approved?}
    B -- Yes --> C[Auto-Approve to Pre-Approved Limit]
    C --> D[Mark as APPROVED]
    B -- No --> E{Auto-Approve Threshold?}
    
    E -- Under Threshold --> D
    E -- Over Threshold --> F[Create AttendancePermission]
    
    F --> G[Route to Supervisor via Workflow Engine]
    G --> H{Supervisor Action}
    
    H -- Approve Full --> D
    H -- Partially Approve --> I[Set approved_ot < rounded_ot]
    I --> J[Mark as PARTIALLY_APPROVED]
    H -- Reject --> K[Set reason, Mark as REJECTED]
    
    D --> L[Enforce Weekly/Monthly Caps]
    J --> L
    
    L --> M((Available for Payroll))
    K --> N((Archived, No Payroll Impact))
```

### State Machine for OvertimeRecord

```mermaid
stateDiagram-v2
    [*] --> DETECTED : Detection Pipeline Completes
    DETECTED --> PENDING_APPROVAL : Requires Approval
    DETECTED --> APPROVED : Auto-Approve Policy
    
    PENDING_APPROVAL --> APPROVED : Supervisor Approves
    PENDING_APPROVAL --> PARTIALLY_APPROVED : Supervisor Reduces Minutes
    PENDING_APPROVAL --> REJECTED : Supervisor Rejects
    
    APPROVED --> CANCELLED : PM Overrides
    PARTIALLY_APPROVED --> CANCELLED : PM Overrides
    
    APPROVED --> [*] : Locked by Payroll
    PARTIALLY_APPROVED --> [*] : Locked by Payroll
    REJECTED --> [*] : Locked by Payroll
```

**Approval Actions:**
1. **Approve:** `approved_ot_minutes` is set equal to `rounded_ot_minutes`. Status -> `APPROVED`.
2. **Partially Approve:** Supervisor decides to pay less than the computed time. `approved_ot_minutes` is set to the chosen value. Status -> `PARTIALLY_APPROVED`.
3. **Reject:** `approved_ot_minutes` is set to 0. Status -> `REJECTED`. Must include a `rejection_reason`.

---

## 5. Weekly/Monthly Cap Enforcement

Statutes and company budgets often limit total overtime per period. Caps are enforced at the point of *approval*, not just detection, to prevent a supervisor from approving 10 hours a day across a week and violating a 20-hour weekly cap.

**Enforcement Mechanism:**
When an approval action is submitted:
1. Begin a database transaction.
2. Select aggregate approved OT for the employee in the current week/month:
   ```sql
   SELECT SUM(approved_ot_minutes) 
   FROM overtime_records 
   WHERE employee_id = $1 
     AND date BETWEEN $2 AND $3 
     AND status IN ('APPROVED', 'PARTIALLY_APPROVED') 
   FOR UPDATE;
   ```
3. Calculate remaining allowance: `remaining = policy.weekly_cap_minutes - current_sum`.
4. If the requested approval amount exceeds `remaining`, clamp the approval to `remaining` and record a system note.
5. If `remaining <= 0`, reject the approval request with a `OT_CAP_EXCEEDED` error.
6. Commit transaction.

**Alerting:** 
If caps are frequently hit, it indicates a workforce shortage. The system emits a `WORKFORCE_SHORTAGE_WARNING` event to the `NotificationsEngine`, prompting HR or the PM to hire more workers rather than relying on maxed-out overtime.

---

## 6. Payroll Integration

The Overtime Engine itself does not calculate final currency payouts; it provides the *payable duration* to the Payroll Engine (`6.10 Payroll domain`).

**Integration Flow:**
1. During a payroll run, the Payroll Engine queries all `OvertimeRecords` for the target `organization_id` and date range where `status IN ('APPROVED', 'PARTIALLY_APPROVED')` and `payroll_run_id IS NULL`.
2. For each record, the Payroll Engine looks up the worker's effective `SalaryStructure`.
3. It calculates the monetary value:
   - For daily wagers: `ot_pay = (daily_rate / standard_hours_per_day) * (approved_ot_minutes / 60) * multiplier_applied`
   - For hourly workers: `ot_pay = hourly_rate * (approved_ot_minutes / 60) * multiplier_applied`
4. The Payroll Engine aggregates this into a specific `PayrollItem` (Salary Component).
5. Upon finalizing the payroll run, the Payroll Engine updates the consumed `OvertimeRecords`, setting their `payroll_run_id` to the ID of the locked run.

**Immutability:**
Once `payroll_run_id` is set, the `OvertimeRecord` is locked. Any subsequent updates to the `AttendanceSession` or attempting to retrospectively reject the OT will fail with an `OT_PAYROLL_LOCKED` error. Adjustments must be handled as arrears in the *next* payroll cycle.

---

## 7. Statutory Compliance (India Context)

As detailed in `compliance/INDIA_COMPLIANCE.md` (§2), the Indian statutory framework mandates specific treatments for overtime. This requires integration between the Overtime Engine and the Compliance Engine (`28_COMPLIANCE.md`).

**Statutory Floor:**
- The statutory minimum for overtime is **not less than twice the normal rate of wages**.
- This means an `ot_multiplier` of `2.0` is the statutory floor for covered establishments.

**Engine Behavior:**
- The system prevents administrators from saving an `OvertimePolicy` with an `ot_multiplier < 2.0` *if* the organization's jurisdiction is set to India and they fall under the applicable Acts.
- This is governed by the Compliance Rule Engine. The Overtime API queries `GET /api/v1/compliance/evaluate?key=ot_multiplier_floor`. If the statutory rule returns `2.0`, validation against `OvertimePolicy` creation enforces it.
- **Versioned Compliance Validation:** Because the statutory floor is a versioned `ComplianceRule`, if the government changes the multiplier to `1.5x` under a new state rule, the Compliance Engine versions the rule, and the Overtime Engine automatically updates its minimum validation threshold based on the rule's `effective_from` date without any code changes.

**Exemptions:**
Not all workers are eligible for statutory OT (e.g., highly skilled managers). The `applicable_employment_types` and `requires_approval` fields ensure that only workers covered by the Minimum Wages Act or the OSH Code accrue OT.

---

## 8. Pre-Approved OT

In construction, overtime is often planned (e.g., a concrete pour requiring workers to stay 4 hours late). The engine supports pre-approving OT to eliminate supervisor friction post-shift.

**Workflow:**
1. Supervisor calls `POST /api/v1/attendance/overtime/pre-approve`.
2. Payload includes `employee_id`, `date`, `max_minutes`, and `reason`.
3. The system stores this intent.
4. When the worker checks out and the OT Detection Pipeline runs (Section 3), Step 4 evaluates the pre-approved intent.
5. If `raw_ot <= max_minutes`, the system bypasses the Workflow Engine entirely, auto-approving up to `raw_ot`, setting status to `APPROVED`, and setting `approved_by` to the Supervisor who issued the pre-approval.
6. If `raw_ot > max_minutes`, `max_minutes` are automatically approved, and the remainder is routed for manual approval as `PARTIALLY_APPROVED_PENDING_REMAINDER` (handled via two separate logical permissions or one tracked permission with partial auto-approval).

---

## 9. Notification and Alerting Integration

The Overtime Engine connects with the Notification Engine (`38_NOTIFICATION_ENGINE.md`) in several places:
- **Pending Approvals:** When an OvertimeRecord transitions to `PENDING_APPROVAL`, a push notification is dispatched to the Supervisor.
- **Worker Confirmation:** If an OvertimeRecord is `APPROVED` or `PARTIALLY_APPROVED`, an SMS or App Push is sent to the worker outlining the approved minutes, preventing month-end disputes.
- **Cap Warnings:** When a worker is at 90% of their weekly/monthly cap, a `CAP_WARNING_THRESHOLD` event notifies the PM that the worker will soon be unable to accrue further OT.

---

## 10. Reporting and Analytics

Overtime data is a critical input for both finance (cost tracking) and HR (fatigue management).

The engine supports the following aggregated views:
- **OT by Employee:** Total approved OT hours per worker per period. Used for fatigue monitoring and safety compliance.
- **OT by Project/Site:** Denormalized `project_id` and `site_id` allow instant querying of overtime hotspots without joining through historical work assignments.
- **Trend Analysis:** Aggregating `DETECTED` vs. `APPROVED` OT over time. A rising trend of detected OT that is constantly rejected signals either poor supervisor communication or systemic understaffing.
- **Cost Projections:** `approved_minutes * estimated_rate * multiplier` provides real-time labour cost overruns to Project Managers before the formal payroll run.

---

## 11. API Endpoints

All endpoints require JWT authentication and evaluate permissions via the RLS and application-layer scoping policies. Tenant IDs are never passed by the client.

| Method | Path | Description | Roles Allowed |
|---|---|---|---|
| `GET` | `/api/v1/attendance/overtime` | List OT records with filters (`status`, `date_range`, `project_id`). | Admin, HR, PM, Supervisor |
| `GET` | `/api/v1/attendance/overtime/:id` | Get detail for a specific OT record. | Admin, HR, PM, Supervisor |
| `POST` | `/api/v1/attendance/overtime/:id/approve` | Approve or partially approve OT. Body: `{ approved_minutes: INT }`. | Supervisor, PM |
| `POST` | `/api/v1/attendance/overtime/:id/reject` | Reject OT. Body: `{ reason: TEXT }`. | Supervisor, PM |
| `POST` | `/api/v1/attendance/overtime/pre-approve` | Register planned OT. Body: `{ worker_id, date, max_minutes, reason }`. | Supervisor, PM |
| `GET` | `/api/v1/attendance/overtime/summary` | Get aggregated stats. Query: `?period=YYYY-MM&group_by=project`. | Admin, HR, PM |
| `GET` | `/api/v1/attendance/overtime/policies` | List configured policies. | Admin, HR |
| `POST` | `/api/v1/attendance/overtime/policies` | Create a new policy version. | Admin, HR |
| `PUT` | `/api/v1/attendance/overtime/policies/:id` | Update an existing policy (creates a new effective-dated version). | Admin, HR |

### Example Payload: Approve OT Request

```json
{
  "approved_minutes": 120,
  "comment": "Approved for late concrete pour at Zone B."
}
```

### Example Payload: Pre-Approve OT Request

```json
{
  "employee_id": "123e4567-e89b-12d3-a456-426614174000",
  "date": "2026-09-25",
  "max_minutes": 180,
  "reason": "Expected delay in material delivery"
}
```

---

## 12. Error Codes

Standardized application errors returned by the API:

- `OT_NOT_FOUND` - Record does not exist or user lacks scope access.
- `OT_ALREADY_APPROVED` - Attempt to approve a record that is already finalized.
- `OT_BELOW_STATUTORY_MINIMUM` - Attempted to save a policy with an `ot_multiplier` below the active compliance rule.
- `OT_CAP_EXCEEDED` - Approval would exceed the weekly or monthly cap defined in the policy.
- `OT_PAYROLL_LOCKED` - Attempt to modify an OT record that has already been consumed by a payroll run.
- `OT_CANNOT_MODIFY_AFTER_PAYROLL` - General safety block preventing history rewriting.
- `OT_INVALID_ROUNDING_RULE` - Unrecognized rounding enum string provided.
- `OT_PRE_APPROVAL_INVALID_DATE` - Attempted to pre-approve OT for a date that has already passed.

---

## 13. Indexes

To support high-performance querying and reporting across millions of historical records, the following composite indexes are required on `overtime_records`:

1. `idx_ot_org_emp_date` - `(organization_id, employee_id, date)`
   - Primary index for retrieving a worker's history during checkout and cap enforcement.
2. `idx_ot_org_proj_date` - `(organization_id, project_id, date)`
   - Supports the Project Manager dashboard and cost allocation queries.
3. `idx_ot_org_status_date` - `(organization_id, status, date)`
   - Used by the Payroll Engine to quickly sweep up `APPROVED` records at month-end.
4. `idx_ot_payroll_run` - `(payroll_run_id)`
   - Allows fast locking and unlocking of batches linked to payroll operations.
5. `idx_ot_permission_id` - `(permission_id)`
   - Used for bidirectional lookups from the Permission Engine.

---

## 14. Concurrency and Locking

Overtime approvals are highly susceptible to race conditions. Two supervisors might simultaneously approve the same pending OT record, or an approval might occur at the exact moment a payroll run initiates.

### Optimistic Locking
The `OvertimeRecord` utilizes optimistic locking via the `updated_at` column (or a dedicated `version` integer). An approval request `POST /api/v1/attendance/overtime/:id/approve` must supply the last known timestamp/version. If the database row has a newer version, the API rejects the request with `HTTP 409 Conflict`.

### Pessimistic Locking for Caps
As described in Section 5, verifying weekly/monthly caps requires reading the sum of past approvals and inserting a new one. This is handled via a pessimistic `SELECT ... FOR UPDATE` lock on the employee's OT records for the active period. This ensures that concurrent approvals cannot bypass the 20-hour weekly cap by reading the sum simultaneously before either transaction commits.

### Payroll Run Boundaries
When a payroll run begins the `CALCULATING` phase, it executes a bulk update to attach its `payroll_run_id` to all eligible OT records. This update acquires a row-level lock. Any concurrent approval attempt will wait for this lock to release, at which point it will fail the `payroll_run_id IS NULL` check, returning an `OT_PAYROLL_LOCKED` error. This guarantees no overtime is approved exactly as the payroll sweeps it.

---

## 15. Edge Cases & Resilience

- **Retroactive Attendance Corrections:** If an `AttendanceSession` is corrected (e.g., checkout time changed from 18:00 to 19:00 via the Permission Engine), a new `raw_ot` must be re-evaluated. If the old `OvertimeRecord` was NOT locked by payroll, it is superseded and its status reset if the numbers changed. If it was locked, an arrears record is generated for the delta in the next period.
- **Cross-Midnight Shifts:** Shift boundaries that cross midnight are handled by tying the `date` of the `OvertimeRecord` to the logical `shift_date` of the `AttendanceSession`. Overtime worked at 2 AM belongs to the previous day's shift, preventing daily cap leakages.
- **Multiple Policy Transitions:** If an employee changes employment types mid-week (e.g., Contract to Permanent), the OT policy applied to a given day is the one active on that specific `date`. The weekly cap logic accounts for this by checking which policy governs the specific records.


---

## 16. Data Seeding & Migrations

When onboarding a new organization, the system must seed a set of default Overtime Policies based on the organization's jurisdiction (e.g., India).

1. **Seeding Script:** The seed_overtime_policies script runs post-tenant creation.
2. **Statutory Alignment:** The script fetches the active ComplianceRule for the jurisdiction and sets ot_multiplier accordingly (e.g., 2.0 for India).
3. **Default Assignment:** A fallback 'Standard Overtime Policy' is created and assigned as the default for all employment types unless overridden.

---

## 17. Performance Considerations

Given the volume of attendance events, the OT Detection Pipeline (Section 3) runs as a background job (BullMQ) rather than blocking the checkout API response.

- **Queue:** ot-detection-queue`n- **Concurrency:** 50 concurrent workers.
- **Idempotency:** The worker is idempotent. If it runs twice for the same AttendanceSession, it checks for an existing OvertimeRecord and gracefully skips or updates based on state.
- **Batch Processing:** End-of-month cap checks and payroll lock sweeps use batch updates to prevent long-running transactions from locking the table.

