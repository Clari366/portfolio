# 19. Payroll Engine

## 1. Architecture Overview

The Payroll Engine is the most critical financial workflow within the Construction Workforce HRM platform. It bridges the gap between raw attendance data, complex statutory compliance rules, and final financial disbursements. As defined in `06_DOMAIN_MODEL.md` §6.10, this engine operates downstream from the Attendance, Exception, and Permission domains.

This engine is divided into three separate bounded domains:
1. **Salary Domain:** Manages compensation structures, individual components (earnings, deductions, statutory contributions), and effective-dated employee salary records.
2. **Payroll Domain:** Manages the transactional lifecycle of payroll calculation, validation, review, approval, and locking across specific time periods.
3. **Payslip Domain:** Handles the generation, storage, and distribution of final payslip documents to employees.

### 1.1 Architectural Principles
- **Transactional & Auditable:** Every state transition in a payroll run is strictly audited. Once locked, payroll records are strictly immutable.
- **Reproducible:** A payroll run relies on historical snapshots of both Employee Salary and Compliance Rules. Re-running a past period must yield identical results unless explicitly instructed to use updated retroactive rules.
- **Server-Authoritative:** All calculations (gross, net, statutory deductions, LOP, OT) are computed server-side. The system never trusts client-submitted derived values (see `06_DOMAIN_MODEL.md` §6.2).
- **Multi-Tenant:** All data models incorporate `organization_id` with RLS (Row Level Security) + app-layer scoping enforcing isolation, per the backend plan.
- **Versioned Compliance Rules:** Rules are resolved based on the event date (specifically the period end date), not the execution date.
- **Asynchronous Processing:** Heavy operations like batch calculations and PDF generation are offloaded to BullMQ background queues.

---

## 2. Salary Data Model

The Salary domain dictates *how* an employee is paid. It separates the structural definition of compensation from the actual assignment to an employee, allowing HR to define standardized bands or templates.

### 2.1 `SalaryStructure`
Defines a template for compensation, applicable to specific employment types.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier |
| `organization_id` | UUID | FK, NOT NULL | Tenant isolation |
| `name` | VARCHAR(255) | NOT NULL | e.g., "Standard Construction Level 1" |
| `code` | VARCHAR(50) | NOT NULL | Unique reference code within the organization |
| `description` | TEXT | NULL | Detailed description of the structure |
| `employment_type_applicability`| VARCHAR[] | NOT NULL | Array of types (e.g., `['PERMANENT', 'CONTRACT', 'DAILY_WAGE']`) |
| `is_active` | BOOLEAN | DEFAULT true | Soft delete / deprecation flag |
| `created_at` | TIMESTAMPTZ | NOT NULL | Timestamp of creation |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Timestamp of last update |

**Design Decision:** Using a structure template prevents duplicating component definitions for every single employee. This aligns with the scalable modular monolith approach outlined in the Backend Plan (Phase 4).

### 2.2 `SalaryComponent`
Defines individual line items within a `SalaryStructure`.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier |
| `organization_id` | UUID | FK, NOT NULL | Tenant isolation |
| `salary_structure_id` | UUID | FK, NOT NULL | Link to parent structure |
| `name` | VARCHAR(255) | NOT NULL | Display name (e.g., "Basic Pay", "PF Employee") |
| `code` | VARCHAR(50) | NOT NULL | System code |
| `component_type` | VARCHAR(50) | NOT NULL | Enum: `EARNING`, `DEDUCTION`, `EMPLOYER_CONTRIBUTION` |
| `sub_type` | VARCHAR(50) | NOT NULL | Enum: `BASIC`, `HRA`, `DA`, `SPECIAL_ALLOWANCE`, `CONVEYANCE`, `MEDICAL`, `PF_EMPLOYEE`, `PF_EMPLOYER`, `ESI_EMPLOYEE`, `ESI_EMPLOYER`, `PT`, `TDS`, `LWF`, `CUSTOM_EARNING`, `CUSTOM_DEDUCTION` |
| `calculation_type` | VARCHAR(50) | NOT NULL | Enum: `FIXED`, `PERCENTAGE`, `FORMULA` |
| `calculation_value` | DECIMAL(10,4)| NULL | Fixed amount or percentage value |
| `percentage_of_component_id`| UUID | FK, NULL | If percentage, which component does it derive from? |
| `formula_expression` | TEXT | NULL | Extensible formula for complex calculations |
| `compliance_rule_id` | UUID | FK, NULL | Links to `ComplianceRule` (`28_COMPLIANCE.md`) for statutory logic |
| `is_statutory` | BOOLEAN | DEFAULT false | Identifies legal compliance components |
| `is_taxable` | BOOLEAN | DEFAULT true | Whether the component attracts TDS |
| `is_pro_rata` | BOOLEAN | DEFAULT true | If true, prorates based on working days/LOP |
| `display_order` | INT | NOT NULL | Order of appearance on payslips |
| `is_active` | BOOLEAN | DEFAULT true | Deprecation flag |
| `created_at` | TIMESTAMPTZ | NOT NULL | |
| `updated_at` | TIMESTAMPTZ | NOT NULL | |

**Design Decision:** Statutory components link to `ComplianceRule` rather than hardcoding logic. This allows the system to fetch the correct PF/ESI ceilings dynamically based on the payroll period's effective date, strictly adhering to the findings in `INDIA_COMPLIANCE.md`.

### 2.3 `EmployeeSalary`
The specific assignment of a salary structure to an employee, with effective dating. This table follows the `EffectiveDatedRepository` pattern.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier |
| `organization_id` | UUID | FK, NOT NULL | Tenant isolation |
| `employee_id` | UUID | FK, NOT NULL | Target employee |
| `salary_structure_id` | UUID | FK, NOT NULL | Applied structure |
| `gross_salary` | DECIMAL(12,2)| NOT NULL | Total gross amount |
| `net_salary` | DECIMAL(12,2)| NOT NULL | Computed net amount |
| `components` | JSONB | NOT NULL | Snapshot of `{ component_id, amount }` for all resolved components |
| `payment_type` | VARCHAR(20) | NOT NULL | Enum: `MONTHLY`, `DAILY`, `HOURLY` |
| `daily_rate` | DECIMAL(10,2)| NULL | Applicable for daily wage workers |
| `hourly_rate` | DECIMAL(10,2)| NULL | Applicable for hourly workers |
| `effective_from` | DATE | NOT NULL | Start date of applicability |
| `effective_to` | DATE | NULL | End date (null if currently active) |
| `revision_number` | INT | NOT NULL | Increments on every change |
| `revision_reason` | TEXT | NULL | Reason for salary assignment |
| `created_at` | TIMESTAMPTZ | NOT NULL | |
| `updated_at` | TIMESTAMPTZ | NOT NULL | |

**Design Decision:** Storing a `JSONB` snapshot of components guarantees that if the `SalaryStructure` is mutated, the historical agreed-upon amounts in `EmployeeSalary` remain intact. History is never overwritten.

### 2.4 `SalaryRevision`
Audit trail of changes to an employee's salary over time.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier |
| `organization_id` | UUID | FK, NOT NULL | Tenant isolation |
| `employee_id` | UUID | FK, NOT NULL | Target employee |
| `previous_salary_id`| UUID | FK, NULL | Null if first salary |
| `new_salary_id` | UUID | FK, NOT NULL | The newly created `EmployeeSalary` |
| `revision_type` | VARCHAR(50) | NOT NULL | Enum: `INCREMENT`, `DECREMENT`, `RESTRUCTURE`, `PROMOTION`, `CORRECTION` |
| `effective_date` | DATE | NOT NULL | Date the revision takes effect |
| `approved_by` | UUID | FK, NOT NULL | User ID of approver |
| `notes` | TEXT | NULL | Justification context |
| `created_at` | TIMESTAMPTZ | NOT NULL | |

---

## 3. Payroll Data Model

The Payroll domain manages the execution of calculations across time periods.

### 3.1 `PayrollPeriod`
Defines the time boundaries for a payroll run.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier |
| `organization_id` | UUID | FK, NOT NULL | Tenant isolation |
| `period_type` | VARCHAR(20) | NOT NULL | Enum: `MONTHLY`, `WEEKLY`, `BIWEEKLY` |
| `period_start` | DATE | NOT NULL | First day of the period |
| `period_end` | DATE | NOT NULL | Last day of the period |
| `year` | INT | NOT NULL | Financial/Calendar year |
| `month` | INT | NULL | Relevant for monthly periods |
| `status` | VARCHAR(20) | NOT NULL | Enum: `OPEN`, `PROCESSING`, `CLOSED`, `LOCKED` |
| `opened_at` | TIMESTAMPTZ | NULL | Timestamp |
| `closed_at` | TIMESTAMPTZ | NULL | Timestamp |
| `locked_at` | TIMESTAMPTZ | NULL | Timestamp |
| `created_at` | TIMESTAMPTZ | NOT NULL | |
| `updated_at` | TIMESTAMPTZ | NOT NULL | |

*Constraint:* `UNIQUE(organization_id, year, month)` for `MONTHLY` periods to prevent duplicate periods.

### 3.2 `PayrollRun`
Represents an instance of calculating payroll for a given period.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier |
| `organization_id` | UUID | FK, NOT NULL | Tenant isolation |
| `payroll_period_id` | UUID | FK, NOT NULL | Target period |
| `run_number` | INT | NOT NULL | Allows re-runs within a period (e.g., draft 1, draft 2) |
| `status` | VARCHAR(50) | NOT NULL | Enum: `DRAFT`, `CALCULATING`, `CALCULATED`, `VALIDATION_FAILED`, `UNDER_REVIEW`, `APPROVED`, `PROCESSED`, `LOCKED` |
| `total_employees` | INT | DEFAULT 0 | Aggregate count |
| `total_gross` | DECIMAL(15,2)| DEFAULT 0 | Aggregate sum |
| `total_deductions` | DECIMAL(15,2)| DEFAULT 0 | Aggregate sum |
| `total_net` | DECIMAL(15,2)| DEFAULT 0 | Aggregate sum |
| `total_employer_contributions`| DECIMAL(15,2)| DEFAULT 0 | Aggregate sum |
| `validation_errors` | JSONB | NULL | Store high-level anomalies |
| `calculated_at` | TIMESTAMPTZ | NULL | Timestamp |
| `approved_by` | UUID | FK, NULL | Approver User ID |
| `approved_at` | TIMESTAMPTZ | NULL | Timestamp |
| `processed_by` | UUID | FK, NULL | Processor User ID |
| `processed_at` | TIMESTAMPTZ | NULL | Timestamp |
| `locked_by` | UUID | FK, NULL | Locker User ID |
| `locked_at` | TIMESTAMPTZ | NULL | Timestamp |
| `compliance_rule_snapshot`| JSONB | NOT NULL | Crucial: Snapshots all compliance rules used during calculation. Re-running the same run uses these rules. |
| `created_at` | TIMESTAMPTZ | NOT NULL | |
| `updated_at` | TIMESTAMPTZ | NOT NULL | |

### 3.3 `PayrollItem`
The individual calculation result for a single employee within a `PayrollRun`.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier |
| `organization_id` | UUID | FK, NOT NULL | Tenant isolation |
| `payroll_run_id` | UUID | FK, NOT NULL | Link to parent run |
| `employee_id` | UUID | FK, NOT NULL | Target employee |
| `employee_salary_id` | UUID | FK, NOT NULL | Which salary record was active |
| `payment_type` | VARCHAR(20) | NOT NULL | Inherited (`MONTHLY`, `DAILY`, `HOURLY`) |
| `working_days_in_period`| INT | NOT NULL | Total expected days |
| `days_worked` | INT | NOT NULL | Actual attended days |
| `days_on_paid_leave`| INT | NOT NULL | Approved paid leave count |
| `days_on_unpaid_leave`| INT | NOT NULL | Approved unpaid leave count |
| `days_absent` | INT | NOT NULL | Unapproved absence count |
| `lop_days` | DECIMAL(5,2) | NOT NULL | Loss of Pay days (usually `days_absent + days_on_unpaid_leave`) |
| `approved_ot_minutes`| INT | NOT NULL | Derived from Overtime Engine |
| `ot_amount` | DECIMAL(10,2)| NOT NULL | Calculated value of OT |
| `gross_earnings` | DECIMAL(12,2)| NOT NULL | Pre-tax, pre-deduction earnings |
| `total_deductions` | DECIMAL(12,2)| NOT NULL | Sum of all deductions |
| `net_pay` | DECIMAL(12,2)| NOT NULL | Final payable amount |
| `employer_contributions`| DECIMAL(12,2)| NOT NULL | PF/ESI paid by employer |
| `component_breakdown` | JSONB | NOT NULL | Array of `{ component_id, component_name, type, amount }` |
| `statutory_breakdown` | JSONB | NOT NULL | `{ pf_employee, pf_employer, esi_employee, esi_employer, pt, tds }` |
| `status` | VARCHAR(20) | NOT NULL | Enum: `CALCULATED`, `VALIDATED`, `ERROR`, `APPROVED` |
| `validation_errors` | JSONB | NULL | Specific errors (e.g., "Negative net pay") |
| `created_at` | TIMESTAMPTZ | NOT NULL | |
| `updated_at` | TIMESTAMPTZ | NOT NULL | |

### 3.4 `PayrollAdjustment`
Ad-hoc additions or subtractions assigned to an employee for a specific run (e.g., bonuses, arrears).

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier |
| `organization_id` | UUID | FK, NOT NULL | Tenant isolation |
| `payroll_run_id` | UUID | FK, NOT NULL | Target run |
| `employee_id` | UUID | FK, NOT NULL | Target employee |
| `adjustment_type` | VARCHAR(50) | NOT NULL | Enum: `ARREARS`, `BONUS`, `ADVANCE_DEDUCTION`, `CORRECTION`, `REIMBURSEMENT`, `CUSTOM` |
| `amount` | DECIMAL(10,2)| NOT NULL | Positive for earnings, negative for deductions |
| `description` | TEXT | NOT NULL | Reason |
| `approved_by` | UUID | FK, NOT NULL | Approver User ID |
| `created_at` | TIMESTAMPTZ | NOT NULL | |

### 3.5 `Payslip`
The document generated post-processing.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier |
| `organization_id` | UUID | FK, NOT NULL | Tenant isolation |
| `payroll_item_id` | UUID | FK, NOT NULL | Link to calculated item |
| `employee_id` | UUID | FK, NOT NULL | Target employee |
| `period_start` | DATE | NOT NULL | From PayrollPeriod |
| `period_end` | DATE | NOT NULL | From PayrollPeriod |
| `generated_at` | TIMESTAMPTZ | NOT NULL | Timestamp of PDF creation |
| `storage_ref` | VARCHAR(500) | NOT NULL | S3 path to PDF |
| `distributed` | BOOLEAN | DEFAULT false| Has it been sent out? |
| `distributed_at` | TIMESTAMPTZ | NULL | Timestamp of distribution |
| `distributed_via` | VARCHAR[] | NULL | e.g., `['EMAIL', 'IN_APP']` |
| `created_at` | TIMESTAMPTZ | NOT NULL | |

---

## 4. Payroll Pipeline

The execution of a payroll run requires strict progression to ensure data integrity and compliance. The pipeline leverages standard approval mechanisms and is heavily asynchronous to ensure stability.

```mermaid
flowchart TD
    S1[Step 1: Open PayrollPeriod] --> S2
    S2[Step 2: Attendance Finalization] --> S3
    S3[Step 3: Leave Finalization] --> S4
    S4[Step 4: LOP Calculation] --> S5
    S5[Step 5: OT Finalization] --> S6
    
    S6[Step 6: Create PayrollRun - DRAFT] --> S7
    
    subgraph Calculation Engine [Step 7: CALCULATING]
        direction TB
        C1[Resolve active EmployeeSalary] --> C2[Calculate Days: Worked, Leave, Absent]
        C2 --> C3[Calculate SalaryComponents]
        C3 --> C3A[BASIC, HRA, DA]
        C3 --> C3B[Statutory: PF, ESI, PT, TDS]
        C3 --> C3C[Adjustments: LOP, OT, Arrears]
        C3A --> C4
        C3B --> C4
        C3C --> C4
        C4[Sum Earnings, Deductions, Net] --> C5[Create PayrollItem]
    end
    
    S7 --> Calculation Engine
    Calculation Engine --> S8[Step 8: CALCULATED]
    
    S8 --> S9{Step 9: VALIDATION}
    S9 -- Fails --> S10[Step 10: VALIDATION_FAILED]
    S10 -- Fix errors & Recalculate --> S7
    
    S9 -- Passes --> S11[Step 11: UNDER_REVIEW]
    S11 -- Admin Review --> S12[Step 12: APPROVED]
    S12 -- Generate Payslips --> S13[Step 13: PROCESSED]
    S13 -- Finalize --> S14[Step 14: LOCKED]
```

### Detailed Pipeline Steps
- **Step 1:** Open `PayrollPeriod` for the month/week. Ensures uniqueness constraints hold.
- **Step 2: Attendance Finalization:** Ensure all `attendance_sessions` in the period are complete. Missing checkouts must be resolved, exceptions handled. Unhandled exceptions block pipeline advancement.
- **Step 3: Leave Finalization:** Ensure all leave requests overlapping the period are either explicitly approved or rejected.
- **Step 4: LOP Calculation:** Identify days absent without approved leave (`lop_days`).
- **Step 5: OT Finalization:** Ensure all overtime records for the period are approved or rejected. Only approved OT is factored.
- **Step 6:** Create `PayrollRun` with status `DRAFT`.
- **Step 7: CALCULATING:** For each eligible employee (executed by BullMQ background workers):
  - **a.** Resolve active `EmployeeSalary` intersecting the period.
  - **b.** Calculate working days, days worked, leave days, absent days.
  - **c.** Calculate each `SalaryComponent`:
    - **BASIC:** `(monthly_amount / working_days) * days_worked`
    - **HRA:** Percentage of calculated BASIC.
    - **DA:** Fixed or percentage.
    - **PF_EMPLOYEE:** 12% of (BASIC + DA) capped at the wage ceiling (ComplianceRule resolved by period end date).
    - **PF_EMPLOYER:** 12% of (BASIC + DA) capped similarly.
    - **ESI:** Evaluated if applicable via ComplianceRule (employee % + employer %).
    - **PT:** Resolved against state slab table via ComplianceRule.
    - **TDS:** Per income projection and tax regime.
    - **LOP deduction:** `(gross / working_days) * lop_days`
    - **OT:** `approved_ot_minutes * rate * multiplier`
  - **d.** Sum gross earnings, total deductions, and net pay.
  - **e.** Create `PayrollItem`.
- **Step 8:** `CALCULATED` state reached when all items are successfully computed and persisted.
- **Step 9: VALIDATION:** System executes integrity checks:
  - Net pay >= 0.
  - Statutory deductions are within legal limits.
  - No active employee is missing from the run.
  - PF/ESI calculations match current compliance rules.
  - Anomalies flagged (e.g., salary jump > 50%, negative net, excessively high OT).
- **Step 10:** If validation fails, transition to `VALIDATION_FAILED` and append error JSON to run and items. Admins can view errors, adjust underlying data, and re-trigger Step 7.
- **Step 11:** Transition to `UNDER_REVIEW` where the Payroll Admin performs manual checks.
- **Step 12:** Transition to `APPROVED` upon Admin (and optionally Owner) sign-off via workflow engine (`39_WORKFLOW_ENGINE.md`). Reuses the generic approval system.
- **Step 13:** Transition to `PROCESSED`. Background workers generate Payslip PDFs, upload to S3, and queue notifications.
- **Step 14:** Transition to `LOCKED`. Record becomes strictly immutable.

---

## 5. Daily Wage Payroll

Construction relies heavily on daily wage workers. Their payroll mechanics differ significantly from monthly salaried staff.
- `days_worked` = Count of valid `attendance_sessions` in the period.
- `gross` = `days_worked * daily_rate`.
- **Deductions:** Statutory compliance (PF/ESI) applies based on configured project/site rules.
- **LOP:** There is no Loss of Pay concept. The worker is simply paid for days actually worked.
- **OT:** Overtime is calculated on top of the daily rate (converted to an hourly basis).

---

## 6. Hourly Payroll

Used for specialized hourly contractors or specific trades.
- `total_hours` = Sum of `computed_working_minutes` / 60 derived from `attendance_sessions`.
- `gross` = `total_hours * hourly_rate`.
- Overtime is calculated separately based on daily/weekly thresholds defined in the shift rules.

---

## 7. Contract Worker Payroll

Handling workers employed via Subcontractors/Vendors.
- **Contractor Pays:** If the vendor is responsible for their workers' payroll, the organization tracks attendance solely to compute **Labour Cost Allocation** (`25_LABOUR_COST.md`). The workers do not enter the standard PayrollRun.
- **Organization Pays:** If the agreement stipulates direct payment by the org, the workers follow the standard payroll pipeline described above.
- This toggle is configurable per `Contractor` agreement.

---

## 8. Compliance Rule Resolution

Crucial principle: **Statutory rules are resolved based on the period's END date.**

*Example scenario from `INDIA_COMPLIANCE.md`:*
The PF wage ceiling is scheduled to increase from ₹15,000 to ₹25,000 effective on **17 Sep 2026**.
- **August 2026 Payroll** (Period 1-31 Aug): System resolves the rule active on 31 Aug (₹15,000).
- **September 2026 Payroll** (Period 1-30 Sep): System resolves the rule active on 30 Sep (₹25,000).

When a `PayrollRun` calculates, it captures a `compliance_rule_snapshot`. If the run is recalculated, it uses the snapshot. This ensures historical consistency. Any subsequent re-run of August 2026 will use the ₹15,000 ceiling, even if the recalculation happens in October 2026.

---

## 9. Payslip Generation

Post-processing artifact generation.
- **Trigger:** Transition of `PayrollRun` to `PROCESSED`.
- **Execution:** BullMQ background jobs iterate over all `PayrollItem` records to offload heavy PDF generation.
- **Template:** The PDF incorporates:
  - Organization details & logo.
  - Employee personal and assignment details.
  - Period start/end dates.
  - Detailed Earnings breakdown.
  - Detailed Deductions breakdown.
  - Statutory contributions block.
  - Net pay.
  - YTD (Year-To-Date) summaries.
- **Storage:** PDFs are uploaded to S3-compatible storage, returning a `storage_ref`.
- **Distribution:** Notifications are dispatched (Email + In-App) via the Notification Engine.

---

## 10. Payroll Locking

The `LOCKED` state provides legal and financial immutability.
- Only a `PROCESSED` run can be transitioned to `LOCKED`.
- Once `LOCKED`, no further edits, recalculations, or deletions are permitted on the run or its associated items.
- Serves as the authoritative record for tax filings and external audits.
- **Unlocking:** Requires exceptional authorization. It must be logged as a severe audit event, requiring a new Architectural Decision Record (ADR-level) approval workflow.
- Locking captures the `locked_by` user ID and `locked_at` timestamp.

---

## 11. Concurrency Protection

Ensuring stable state transitions in a multi-actor environment.
- **Exclusivity:** Database unique index `(organization_id, year, month)` on `PayrollPeriod` prevents multiple active monthly runs for the same org.
- **Advisory Locks:** Postgres Advisory Locks must be utilized during state transitions (e.g., `CALCULATING` -> `CALCULATED`) to prevent race conditions if multiple admins trigger actions simultaneously.
- **Idempotency:** The payroll calculation phase is designed to be idempotent. Triggering a recalculate while in `DRAFT` or `CALCULATED` will safely overwrite existing `PayrollItem` records without duplication.

---

## 12. Final Settlement (Offboarding)

The process of closing accounts when an employee leaves the organization.
- **Trigger:** Employee status changes to offboarded.
- **Execution:** Creates a specialized `PayrollRun` with `type = FINAL_SETTLEMENT`.
- **Calculations include:**
  - Prorated salary for the final month.
  - Leave encashment (resolving `leave_balances`).
  - Gratuity calculation (if statutory tenure met).
  - Processing pending reimbursements.
  - Recoveries (outstanding advances, unreturned assets/tools).
- Follows the standard validation and approval pipeline before final disbursement.

---

## 13. API Endpoints

Complete API surface exposed by the `payroll` module. Follows the REST conventions in `35_API_SPECIFICATION.md`.

### Salary Management
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/salary/structures` | List configured structures |
| `POST` | `/api/v1/salary/structures` | Create new structure |
| `GET` | `/api/v1/salary/components` | List available components |
| `GET` | `/api/v1/salary/employees/:id` | Get active salary for employee |
| `POST` | `/api/v1/salary/employees/:id/revise`| Create a `SalaryRevision` |

### Payroll Operations
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/v1/payroll/periods` | Open a new period |
| `POST` | `/api/v1/payroll/runs` | Create a draft run |
| `GET` | `/api/v1/payroll/runs/:id` | Get run status and summary |
| `POST` | `/api/v1/payroll/runs/:id/calculate` | Trigger calculation (Async) |
| `POST` | `/api/v1/payroll/runs/:id/validate` | Trigger validation checks |
| `POST` | `/api/v1/payroll/runs/:id/approve` | Submit for approval |
| `POST` | `/api/v1/payroll/runs/:id/process` | Generate payslips |
| `POST` | `/api/v1/payroll/runs/:id/lock` | Permanently lock run |

### Payslips & Reports
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/payslips` | List generated payslips |
| `GET` | `/api/v1/payslips/:id/download` | Retrieve signed S3 URL |
| `GET` | `/api/v1/payroll/summary` | Aggregate reporting |
| `GET` | `/api/v1/payroll/statutory-report`| Generate PF/ESI/PT compliance exports |

---

## 14. Error Codes

Standardized error codes emitted by the Payroll Engine APIs. These integrate with the global exception filter.

| Code | Meaning |
|---|---|
| `PAY_PERIOD_EXISTS` | A payroll period for this month/year already exists. |
| `PAY_RUN_IN_PROGRESS` | Cannot start a new calculation; an existing run is calculating. |
| `PAY_VALIDATION_FAILED` | Integrity checks failed (e.g., negative net pay). |
| `PAY_NOT_CALCULATED` | Attempted to approve a run that hasn't successfully calculated. |
| `PAY_ALREADY_APPROVED` | State transition error: run is already approved. |
| `PAY_LOCKED` | Attempted mutation on a locked run. |
| `PAY_SALARY_NOT_FOUND` | Active `EmployeeSalary` missing for a worker in the period. |
| `PAY_COMPLIANCE_RULE_MISSING` | Required statutory rule not defined for the period's date. |
| `PAY_NET_NEGATIVE` | Derived net pay dropped below zero. |

---

## 15. Database Indexes

Critical indexes required for query performance in Postgres.

- **`PayrollPeriod`:** `CREATE UNIQUE INDEX idx_payroll_period_monthly ON payroll_periods (organization_id, year, month) WHERE period_type = 'MONTHLY';`
- **`PayrollItem`:** `CREATE UNIQUE INDEX idx_payroll_item_run_emp ON payroll_items (payroll_run_id, employee_id);`
- **`EmployeeSalary`:** `CREATE INDEX idx_emp_salary_effective ON employee_salaries (employee_id, effective_from, effective_to);` (Optimized for resolving active salary via date overlap).
- **`Payslip`:** `CREATE INDEX idx_payslip_emp_period ON payslips (employee_id, period_start, period_end);`

---

## 16. Audit & State Transition

Every state transition within the payroll lifecycle is strictly tracked using the centralized Audit framework (`AuditLogInterceptor`), ensuring comprehensive historical traceability.

Auditable actions include:
- `SALARY_CHANGE`: Logs old salary ID, new salary ID, and approver.
- `PAYROLL_CALCULATE`: Logs trigger time, actor, and run ID.
- `PAYROLL_VALIDATE`: Logs validation outcome and error array.
- `PAYROLL_APPROVE`: Logs approver ID, workflow instance.
- `PAYROLL_PROCESS`: Logs payslip generation triggers.
- `PAYROLL_LOCK`: Logs permanent lock assertion, actor, timestamp.

This guarantees adherence to financial compliance standards and supports external financial audits without manual log parsing.
