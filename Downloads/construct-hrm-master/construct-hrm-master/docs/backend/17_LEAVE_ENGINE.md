# 17. Leave Engine Specification

## 1. Architecture Overview

The Leave Engine is a critical module in the Construction HRM SaaS product. It handles the complete lifecycle of employee leave requests, leave accruals, carry-forwards, and leave policies, integrating deeply with roster planning, daily attendance validation, and payroll processing. 

### 1.1 Core Principles
- **Multi-Tenant Design**: Every record requires an `organization_id` strictly enforced at the application and DB layer (RLS + Prisma middlewares).
- **Event-Sourced Pattern**: Balance adjustments, accruals, and approvals are tracked via the `LeaveLedger` to provide a complete, immutable audit trail. `LeaveBalance` is a computed view of the ledger (though materialized for performance).
- **Server-Authoritative Computations**: Calculations of required leave days (accounting for half-days, public holidays, weekly offs, and sandwich rules) are strictly performed on the backend. The client requests a range; the server computes the actual debit.
- **Workflow Engine Reusability**: The leave approval process defers entirely to the generic Approval Engine (`39_WORKFLOW_ENGINE.md`), preventing fragmented, hard-coded approval hierarchies within the Leave Engine itself.
- **Configurability First**: Statutory leave (e.g., Earned Leave) is linked to versioned compliance rules (see `28_COMPLIANCE.md` and `INDIA_COMPLIANCE.md`), whereas company-specific leaves (Casual, Sick, Comp-Off) are highly configurable per organization.

### 1.2 System Context
- **Roster System**: Pre-emptively updates rosters to reflect scheduled leaves.
- **Attendance System**: Cross-checks check-ins against approved leaves (logging exceptions if workers check in while supposedly on leave).
- **Payroll System**: Computes LOP (Loss of Pay) days based on unpaid leaves and total absent days.

---

## 2. Data Model

The data model for the Leave Engine follows the overarching domain model rules described in `06_DOMAIN_MODEL.md`.

### 2.1 LeaveType
Represents the category of leave available within an organization.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier |
| `organization_id` | UUID | FK, NOT NULL | Tenant isolation |
| `name` | VARCHAR | NOT NULL | Display name (e.g., "Sick Leave") |
| `code` | VARCHAR | NOT NULL | Short code (e.g., "SL") |
| `category` | ENUM | NOT NULL | `EARNED`, `CASUAL`, `SICK`, `COMP_OFF`, `MATERNITY`, `PATERNITY`, `BEREAVEMENT`, `UNPAID`, `CUSTOM` |
| `is_paid` | BOOLEAN | NOT NULL | Determines payroll impact |
| `is_statutory` | BOOLEAN | NOT NULL | True if mandated by law |
| `compliance_rule_id` | UUID | FK, NULL | Links to `compliance_rules` if `is_statutory` is true |
| `requires_approval` | BOOLEAN | DEFAULT true | Does this leave need manager approval? |
| `requires_medical_certificate` | BOOLEAN | DEFAULT false | Policy requirement for evidence |
| `medical_certificate_after_days` | INT | NULL | e.g., Requires cert if leave > 2 days |
| `min_notice_days` | INT | DEFAULT 0 | Required advance notice in days |
| `max_consecutive_days` | INT | NULL | Max continuous days allowed |
| `allow_half_day` | BOOLEAN | DEFAULT true | Can the worker take 0.5 days? |
| `allow_negative_balance` | BOOLEAN | DEFAULT false | Can balance go below zero? |
| `color_code` | VARCHAR | NULL | UI rendering color |
| `is_active` | BOOLEAN | DEFAULT true | Soft delete/disable flag |
| `created_at` | TIMESTAMPTZ | NOT NULL | Audit timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Audit timestamp |

### 2.2 LeavePolicy
Defines the accrual, entitlement, and expiry rules for a specific `LeaveType`.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier |
| `organization_id` | UUID | FK, NOT NULL | Tenant isolation |
| `leave_type_id` | UUID | FK, NOT NULL | Links to `LeaveType` |
| `name` | VARCHAR | NOT NULL | e.g., "Standard SL Policy" |
| `description` | TEXT | NULL | Contextual information |
| `annual_entitlement` | DECIMAL | NOT NULL | Total days per year |
| `accrual_type` | ENUM | NOT NULL | `ANNUAL`, `MONTHLY`, `QUARTERLY`, `NONE` |
| `accrual_amount` | DECIMAL | NOT NULL | e.g., 1.25/month |
| `accrual_start` | ENUM | NOT NULL | `JOINING_DATE`, `FINANCIAL_YEAR_START`, `CALENDAR_YEAR_START` |
| `carry_forward_enabled` | BOOLEAN | NOT NULL | Can balance roll over? |
| `carry_forward_max_days` | DECIMAL | NULL | Cap on carry forward |
| `carry_forward_expiry_months` | INT | NULL | Months until carried days lapse |
| `encashment_enabled` | BOOLEAN | DEFAULT false | Can it be paid out? |
| `encashment_max_days` | DECIMAL | NULL | Cap on encashment |
| `pro_rata_for_new_joiners` | BOOLEAN | DEFAULT true | Pro-rate first year |
| `applicable_to` | ENUM | NOT NULL | `ALL`, `PERMANENT`, `CONTRACT`, `DAILY_WAGE`, `CUSTOM` |
| `applicable_employment_types` | VARCHAR[] | NULL | Used if `applicable_to` is `CUSTOM` |
| `effective_from` | DATE | NOT NULL | Policy versioning start |
| `effective_to` | DATE | NULL | Policy versioning end |
| `is_active` | BOOLEAN | DEFAULT true | Is policy currently applied? |
| `created_at` | TIMESTAMPTZ | NOT NULL | Audit timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Audit timestamp |

### 2.3 LeaveBalance
The materialized view of an employee's leave availability per type per financial year.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier |
| `organization_id` | UUID | FK, NOT NULL | Tenant isolation |
| `employee_id` | UUID | FK, NOT NULL | Links to `employees` |
| `leave_type_id` | UUID | FK, NOT NULL | Links to `LeaveType` |
| `leave_policy_id` | UUID | FK, NOT NULL | The policy governing this balance |
| `financial_year` | INT | NOT NULL | e.g., 2026 |
| `opening_balance` | DECIMAL | NOT NULL | Balance at start of FY |
| `accrued` | DECIMAL | NOT NULL | Total accrued this FY |
| `carry_forwarded` | DECIMAL | NOT NULL | Days carried from previous FY |
| `used` | DECIMAL | NOT NULL | Total days consumed |
| `adjusted` | DECIMAL | NOT NULL | Manual admin overrides (+/-) |
| `available` | DECIMAL | NOT NULL | `opening + accrued + CF - used + adjusted` |
| `as_of` | DATE | NOT NULL | Date of last calculation |
| `created_at` | TIMESTAMPTZ | NOT NULL | Audit timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Audit timestamp |

*Note: Unique constraint on `(organization_id, employee_id, leave_type_id, financial_year)`.*

### 2.4 LeaveLedger
The immutable event log for all balance changes.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier |
| `organization_id` | UUID | FK, NOT NULL | Tenant isolation |
| `employee_id` | UUID | FK, NOT NULL | Links to `employees` |
| `leave_type_id` | UUID | FK, NOT NULL | Links to `LeaveType` |
| `transaction_type`| ENUM | NOT NULL | `ACCRUAL`, `CARRY_FORWARD`, `USED`, `CANCELLED`, `ADJUSTMENT`, `ENCASHMENT`, `LAPSED` |
| `days` | DECIMAL | NOT NULL | Positive for credits, negative for debits |
| `balance_after` | DECIMAL | NOT NULL | Resulting balance |
| `reference_type` | ENUM | NOT NULL | `LEAVE_REQUEST`, `ACCRUAL_JOB`, `ADMIN_ADJUSTMENT`, `CARRY_FORWARD_JOB`, `EXPIRY_JOB`, `PAYROLL` |
| `reference_id` | UUID | NULL | Links to specific entity (e.g., LeaveRequest ID) |
| `notes` | TEXT | NULL | Human readable reason |
| `effective_date` | DATE | NOT NULL | Date transaction takes effect |
| `created_at` | TIMESTAMPTZ | NOT NULL | Audit timestamp |

### 2.5 LeaveRequest
The actual request submitted by an employee.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier |
| `organization_id` | UUID | FK, NOT NULL | Tenant isolation |
| `employee_id` | UUID | FK, NOT NULL | Links to `employees` |
| `leave_type_id` | UUID | FK, NOT NULL | Links to `LeaveType` |
| `leave_policy_id` | UUID | FK, NOT NULL | Policy snapshot applied |
| `start_date` | DATE | NOT NULL | First day of leave |
| `end_date` | DATE | NOT NULL | Last day of leave |
| `total_days` | DECIMAL | NOT NULL | Computed debit amount |
| `is_half_day` | BOOLEAN | DEFAULT false | True if applying for 0.5 days |
| `half_day_type` | ENUM | NULL | `FIRST_HALF`, `SECOND_HALF` |
| `reason` | TEXT | NOT NULL | Employee's justification |
| `medical_certificate_url` | VARCHAR | NULL | Storage link to proof |
| `status` | ENUM | NOT NULL | `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`, `WITHDRAWN` |
| `cancellation_reason` | TEXT | NULL | Why it was cancelled |
| `approval_request_id` | UUID | FK, NULL | Link to generic workflow engine |
| `applied_on` | TIMESTAMPTZ | NOT NULL | Submission timestamp |
| `approved_by` | UUID | FK, NULL | Final approver (denormalized for quick read) |
| `approved_at` | TIMESTAMPTZ | NULL | Approval timestamp |
| `created_at` | TIMESTAMPTZ | NOT NULL | Audit timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Audit timestamp |

### 2.6 Holiday
Organization or site-specific public/restricted holidays.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier |
| `organization_id` | UUID | FK, NOT NULL | Tenant isolation |
| `name` | VARCHAR | NOT NULL | e.g., "Diwali" |
| `date` | DATE | NOT NULL | Holiday date |
| `type` | ENUM | NOT NULL | `NATIONAL`, `STATE`, `RESTRICTED`, `COMPANY` |
| `is_optional` | BOOLEAN | NOT NULL | Employees can optionally select |
| `applicable_sites`| UUID[] | NULL | If null, applies to all org sites |
| `applicable_states`| VARCHAR[] | NULL | For state-specific holidays |
| `created_at` | TIMESTAMPTZ | NOT NULL | Audit timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Audit timestamp |

*Note: Unique constraint on `(organization_id, date, name)`.*

---

## 3. Accrual Engine (Background Job)

The Accrual Engine uses **BullMQ** to process period-based leave credits asynchronously.

### 3.1 Job Scheduling
- Scheduled via a master cron job running daily at `00:30 UTC`.
- It identifies all `organizations` and active `LeavePolicy` rows where an accrual cycle is due (monthly, quarterly, or yearly transition).

### 3.2 Processing Logic
For a given `LeavePolicy` (e.g., Monthly Accrual):
1. **Identify Eligible Employees**: Fetch all employees matching `applicable_to` and `applicable_employment_types` tied to the organization.
2. **Pro-Rata Calculation**:
   - If `pro_rata_for_new_joiners` is true and employee joined mid-month:
   - `Prorated = (AccrualAmount / DaysInMonth) * DaysWorkedInMonth`
3. **Idempotency Check**: Query `LeaveLedger` to ensure no `ACCRUAL` transaction exists for this `employee_id`, `leave_type_id`, and `effective_date` (e.g., 2026-10-01).
4. **Transaction Execution** (Database Transaction):
   - Insert into `LeaveLedger` with `transaction_type = ACCRUAL`, `days = computed_amount`, `reference_type = ACCRUAL_JOB`.
   - Update `LeaveBalance` setting `accrued = accrued + computed_amount` and updating `available` and `as_of`.

### 3.3 Example: Monthly Earned Leave
- Policy: 1.25 days per month.
- Trigger: 1st of every month.
- Ledger entry created for 1.25 days.

---

## 4. Carry-Forward Engine (Background Job)

Runs at the boundary of the `financial_year` configured for the organization (e.g., April 1st for India, or Jan 1st for standard Calendar).

### 4.1 Execution Flow
1. Fetch all active balances for the closing year.
2. For each balance, check the associated `LeavePolicy`.
3. If `carry_forward_enabled` is true:
   - `carry_over = Min(closing_available_balance, carry_forward_max_days)`.
   - `lapsed_days = closing_available_balance - carry_over`.
4. Create New Financial Year `LeaveBalance` record:
   - `opening_balance = 0`
   - `carry_forwarded = carry_over`
5. Ledger Entries:
   - Debit `LAPSED` for `lapsed_days` on the last day of the old year.
   - Credit `CARRY_FORWARD` for `carry_over` on the first day of the new year.

---

## 5. Leave Request Flow

The request process integrates with the global Workflow Engine.

```mermaid
sequenceDiagram
    participant EMP as Employee (Client)
    participant API as Leave API
    participant ENG as Leave Engine
    participant WF as Workflow Engine
    participant DB as Database (Prisma)
    participant ROS as Roster Engine

    EMP->>API: POST /api/v1/leaves/requests (start_date, end_date, type)
    API->>ENG: validateRequest()
    ENG->>DB: Check LeaveBalance & LeaveType rules
    ENG->>ENG: Check overlapping requests & blackout periods
    ENG->>ENG: calculateTotalDays(exclude holidays/weekends)
    ENG->>DB: Create LeaveRequest (status: PENDING)
    ENG->>WF: createApprovalRequest(LeaveRequest_ID)
    WF-->>ENG: ApprovalRequest_ID
    ENG->>DB: Update LeaveRequest with ApprovalRequest_ID
    API-->>EMP: 201 Created (Status: PENDING)

    Note over WF, EMP: Approver receives notification and reviews

    WF->>ENG: Webhook/Event: workflow.approved
    ENG->>DB: BEGIN TRANSACTION
    ENG->>DB: Update LeaveRequest (status: APPROVED)
    ENG->>DB: Insert LeaveLedger (USED, -days)
    ENG->>DB: Update LeaveBalance (used = used + days, available = available - days)
    ENG->>ROS: Update Roster (status: ON_LEAVE)
    DB->>ENG: COMMIT
    ENG-->>EMP: Send Notification (Approved)
```

---

## 6. Half-Day Leave

To support precision attendance and manufacturing/construction shift requirements:

- **Data Representation**: `is_half_day` flag with `half_day_type` (`FIRST_HALF` or `SECOND_HALF`).
- **Validation**:
  - Requires `LeaveType.allow_half_day == true`.
  - Can only be applied for a single day (`start_date == end_date`).
- **Accounting**: Deducts `0.5` from `total_days` and `LeaveBalance`.
- **Attendance Impact**:
  - `FIRST_HALF`: Worker is expected to check in for the second half of their shift. The Shift Engine adjusts the late threshold to start from the mid-point of the shift.
  - `SECOND_HALF`: Worker is expected to check out at the mid-point. Overstaying might trigger overtime, early checkout triggers exception.

---

## 7. Holiday Collision Detection

The `calculateTotalDays` function runs server-side to prevent clients from tampering with deduction counts.

### 7.1 Algorithm
1. Generate an array of dates from `start_date` to `end_date`.
2. Fetch `Holidays` applicable to the worker's `organization_id` and assigned `site_id` for that date range.
3. Fetch worker's assigned `ShiftRule` to determine `weekly_off` days (e.g., Sunday).
4. Iterate through the dates:
   - If `date` is in `Holidays` -> Skip (do not count).
   - If `date` is a `weekly_off` -> Skip.
   - Else -> Count +1.
5. If `is_half_day` is true, count is `0.5`.

### 7.2 Sandwich Rule
Certain statutory or company policies enforce the "Sandwich Rule": if an employee takes leave on Friday and Monday, the intervening weekend (Saturday, Sunday) is also counted as leave.
- This is a toggleable configuration on `LeavePolicy`.
- If active, the algorithm checks if the day before and the day after a holiday/weekend are both marked as leave. If true, the holiday/weekend is counted as leave and debited from the balance.

---

## 8. Leave-Roster Integration

Leaves heavily impact shift planning (`23_WORKFORCE_PLANNING.md`).

- **Pre-Booking**: When a leave is APPROVED, the Leave Engine fires a domain event `leave.approved`.
- The Roster Engine listens for this event. For the date range of the leave, it queries the `Roster` table.
- If roster rows exist for those dates for the worker, they are updated from `SCHEDULED` to `ON_LEAVE`.
- If roster rows are not yet generated, the auto-scheduler skips assigning shifts to this worker for those dates and logs them as `ON_LEAVE`.
- **Cancellation**: If a leave is cancelled, `leave.cancelled` event triggers the Roster Engine to restore the worker to `SCHEDULED` status using their default shift.

---

## 9. Leave-Attendance Integration

To prevent policy violations at the gate/turnstile:

- **No Expectation**: On a fully approved leave day, the Attendance Engine flags the session as `ON_LEAVE`. A missing check-in does *not* generate a `MISSING_CHECKOUT` or `LATE` exception.
- **Physical Overrides**: If a worker physically badges in via biometric or face recognition while `ON_LEAVE`, the system *accepts* the punch (as they may have verbally cancelled the leave and shown up to work).
  - An `attendance_exceptions` record of type `UNEXPECTED_ATTENDANCE` is created.
  - The supervisor is alerted to reconcile.
  - If approved to work, the Leave Request must be cancelled (or adjusted) manually.
- **Half Days**: For `FIRST_HALF` leave, the system expects a check-in halfway through the shift. For `SECOND_HALF`, a check-out is expected halfway.

---

## 10. Leave-Payroll Integration

The ultimate consumer of leave data is Payroll (`20_OVERTIME_ENGINE.md` and Payroll module).

- **Paid vs Unpaid**: Configured at the `LeaveType` level (`is_paid`).
- **Loss of Pay (LOP)**:
  - During a payroll run, the engine queries the Leave Engine for all leave days consumed in the period.
  - It segregates them into Paid Leaves and Unpaid Leaves.
  - `LOP_Days` = (Total Absent Days) - (Approved Paid Leaves) + (Approved Unpaid Leaves).
  - Note: Approved unpaid leaves explicitly deduct from salary without penalizing attendance compliance.
- **Leave Encashment**: If `encashment_enabled` is true, workers can apply for encashment. This flows through approval. Once approved, the Leave Engine debits the balance with `ENCASHMENT` transaction, and sends an instruction to Payroll to add an `Earning` component to the next payslip.

---

## 11. Negative Balance

Some organizations allow employees to borrow against future accruals (commonly used for Sick Leave).

- Governed by `allow_negative_balance` flag on `LeaveType`.
- If true, `validateRequest()` skips the `total_days <= available_balance` check.
- The `available` balance goes into the negative.
- As the Accrual Engine runs in subsequent months, the new credits will pay down the negative balance.
- **Exit Formalities (Full & Final Settlement)**: If an employee resigns and their `available` balance is negative, the Payroll engine calculates the monetary value of those negative days and adds it as a deduction in the final paycheck.

---

## 12. Comp-Off (Compensatory Off)

Construction workers often work on public holidays or weekends to meet project deadlines.

- **Accrual**: Unlike scheduled monthly accrual, Comp-Off is strictly event-driven. When the Attendance Engine detects an employee worked on a scheduled weekly off or holiday, it generates a `COMP_OFF_ELIGIBLE` event.
- **Granting**: A supervisor or HR approves this event, which triggers the Leave Engine to create a manual `ACCRUAL` ledger entry for the `COMP_OFF` Leave Type.
- **Expiry**: Comp-offs usually expire rapidly (e.g., within 30 to 90 days). The `LeavePolicy` for Comp-Off uses the `carry_forward_expiry_months` to track this. An `EXPIRY_JOB` background task sweeps expired comp-offs daily, creating `LAPSED` ledger entries.

---

## 13. API Endpoints

All endpoints require standard Bearer token authentication and RBAC evaluation. Responses follow the standard JSON envelop.

| Method | Path | Description | Authorization Roles |
|---|---|---|---|
| `GET` | `/api/v1/leaves/types` | List active leave types & rules | All Authenticated |
| `POST` | `/api/v1/leaves/types` | Create a new leave type | HR_ADMIN, ORG_ADMIN |
| `PUT` | `/api/v1/leaves/types/:id` | Update leave type configuration | HR_ADMIN, ORG_ADMIN |
| `GET` | `/api/v1/leaves/policies` | List all leave policies | HR_ADMIN, ORG_ADMIN |
| `POST` | `/api/v1/leaves/policies` | Create leave policy | HR_ADMIN, ORG_ADMIN |
| `GET` | `/api/v1/leaves/balances` | Get balances for current user | EMP, CONTRACTOR |
| `GET` | `/api/v1/leaves/balances/:employeeId` | Get specific employee balances | SUPERVISOR, HR, PM |
| `POST` | `/api/v1/leaves/requests` | Submit a leave request | EMP, CONTRACTOR |
| `GET` | `/api/v1/leaves/requests` | List leave requests (paginated) | All Authenticated |
| `GET` | `/api/v1/leaves/requests/:id` | Get details of a leave request | All Authenticated |
| `POST` | `/api/v1/leaves/requests/:id/cancel` | Cancel an approved request | EMP (if future), HR |
| `POST` | `/api/v1/leaves/requests/:id/withdraw` | Withdraw a pending request | EMP, CONTRACTOR |
| `GET` | `/api/v1/holidays` | List holidays for the year | All Authenticated |
| `POST` | `/api/v1/holidays` | Create holiday | HR_ADMIN, ORG_ADMIN |
| `GET` | `/api/v1/leaves/ledger/:employeeId` | View transaction history | HR, ORG_ADMIN |
| `POST` | `/api/v1/leaves/adjustments` | Manually credit/debit leave | HR_ADMIN, ORG_ADMIN |

### 13.1 Example Payload: Submit Request
```json
{
  "leave_type_id": "uuid-of-sick-leave",
  "start_date": "2026-10-15",
  "end_date": "2026-10-16",
  "is_half_day": false,
  "reason": "Viral fever",
  "medical_certificate_url": "s3://bucket/docs/med_cert.pdf"
}
```

---

## 14. Error Codes

Standard HTTP status codes apply. The response body includes a specific `errorCode` for client localization and handling.

| Error Code | HTTP Status | Reason |
|---|---|---|
| `LEAVE_INSUFFICIENT_BALANCE` | 422 | Requested days exceed available balance and negative balance is not allowed. |
| `LEAVE_OVERLAP` | 409 | Existing overlapping request found in PENDING or APPROVED state. |
| `LEAVE_MIN_NOTICE` | 422 | Request does not satisfy the `min_notice_days` configuration. |
| `LEAVE_MAX_CONSECUTIVE` | 422 | Exceeds the maximum continuous days allowed for this leave type. |
| `LEAVE_BLACKOUT_PERIOD` | 403 | Leave dates fall into an HR-configured blackout period. |
| `LEAVE_ALREADY_APPROVED` | 400 | Attempted to withdraw a request that is already approved. |
| `LEAVE_ALREADY_CANCELLED` | 400 | Attempted to act on a request that is already cancelled. |
| `LEAVE_POLICY_NOT_FOUND` | 404 | No active policy found for the employee for this leave type. |
| `LEAVE_TYPE_INACTIVE` | 400 | Attempted to apply for a disabled leave type. |

---

## 15. Indexes & Performance Optimizations

To support heavy querying during payroll runs and UI dashboards, the following database indexes are mandated:

### 15.1 LeaveRequest
- `CREATE INDEX idx_leave_requests_org_emp_status ON leave_requests (organization_id, employee_id, status);`
  *Usage*: "Get all my pending leaves" or "Get all approved leaves for worker X".
- `CREATE INDEX idx_leave_requests_org_emp_dates ON leave_requests (organization_id, employee_id, start_date, end_date);`
  *Usage*: Rapid overlap detection during `validateRequest()`.

### 15.2 LeaveLedger
- `CREATE INDEX idx_leave_ledger_org_emp_type ON leave_ledger (organization_id, employee_id, leave_type_id);`
  *Usage*: Fetching transaction history for reconciliation.

### 15.3 LeaveBalance
- `CREATE UNIQUE INDEX uniq_leave_balance ON leave_balances (organization_id, employee_id, leave_type_id, financial_year);`
  *Usage*: Fast lookup for remaining balance and idempotency checks.

### 15.4 Holiday
- `CREATE INDEX idx_holidays_org_date ON holidays (organization_id, date);`
  *Usage*: Heavily queried by `calculateTotalDays()` during leave application.

---

## 16. Security & Data Privacy Constraints

- **Medical Certificates**: URLs stored in `medical_certificate_url` must point to private S3 buckets. The API must issue signed URLs valid for short durations (e.g., 5 minutes) when retrieved by a supervisor or HR. They must not be public.
- **Tenant Leakage**: Every query hitting `LeaveLedger` or `LeaveRequest` MUST include `organization_id` extracted from the JWT token, preventing Cross-Tenant IDOR (Insecure Direct Object Reference).
- **Audit Trails**: Manual adjustments via `/api/v1/leaves/adjustments` require strong audit logging. The `actor_id` from the JWT must be recorded in the `audit_logs` table (refer to `30_SECURITY.md`).

## 17. Extending to Compliance Rule Engine

Statutory leaves (like Earned Leave mandated by the OSH Code or state acts) are tightly bound to the `compliance_rules` table.
- When an HR admin configures `LeaveType` with `is_statutory = true`, they must select a `compliance_rule_id`.
- The Leave Engine guarantees that the `accrual_amount` and `carry_forward_max_days` on the associated `LeavePolicy` cannot be set lower than the versioned value prescribed in the `compliance_rules` table.
- This prevents unintentional violations of state labor laws (as outlined in `INDIA_COMPLIANCE.md`).
