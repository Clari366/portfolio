# 20. Project Labour Cost Architecture

## 1. Architecture Overview

The Project Labour Cost module bridges the Human Resources (HR) and Payroll systems with Construction Project Management. It tracks the true, granular cost of labour (both direct employees and contractor-supplied workers) down to the Project, Site, and Zone level on a daily basis.

This module acts as the financial translation layer of physical work events. By combining time-in-attendance records, work assignments, and compensation data, it answers critical business questions:
- What is the daily burn rate of human capital on Site A?
- How much did we spend on Carpenters versus Electricians yesterday?
- How much of this month's payroll is apportioned to the Foundation phase versus the Finishing phase?

The module follows the architectural rules defined in `06_DOMAIN_MODEL.md`:
1. **Multi-tenant:** Every record includes `organization_id`, secured via RLS and application-layer scoping.
2. **Server-authoritative:** Cost values are calculated purely on the backend. Client systems cannot post derived cost values.
3. **Effective-dated inputs:** Cost calculation relies on the exact compensation rules, work assignments, and compliance settings effective on the specific date of the work event.

### 1.1 Context Diagram

```mermaid
flowchart TD
    subgraph Operations["Operations / HR"]
        WA[Work Assignment]
        ATT[Attendance Events]
        EXC[Exceptions & Approvals]
    end

    subgraph Payroll["Payroll System"]
        COMP[Compensation / Rates]
        PR[Payroll Runs]
    end

    subgraph Costing["Project Labour Costing"]
        CALC[Daily Cost Calculation Engine]
        LCA[(Labour Cost Allocations)]
        BUD[(Project Budgets)]
        REC[Payroll Reconciliation]
    end

    WA --> |Provides context Project/Site/Zone/Trade| CALC
    ATT --> |Provides hours worked| CALC
    EXC --> |Provides approved OT| CALC
    COMP --> |Provides daily/hourly rates| CALC
    
    CALC --> LCA
    LCA --> REC
    PR --> |Actual net + statutory cost| REC
    REC --> |Adjusts to actuals| LCA
    
    LCA --> REP[Reporting & Analytics]
    BUD --> REP
```

---

## 2. Core Data Model

The data model captures daily allocations and higher-level budgets.

### 2.1 `labour_cost_allocations`

This is the primary transactional table. One record is created per worker, per day, per discrete assignment (if a worker shifts sites in a single day, there may be multiple records, though typically it's 1:1 with `attendance_sessions`).

| Column Name | Data Type | Nullable | Description |
|---|---|---|---|
| `id` | UUID | No | Primary Key |
| `organization_id` | UUID | No | Tenant isolation key |
| `date` | DATE | No | The calendar date the work occurred |
| `project_id` | UUID | No | FK to `projects` |
| `site_id` | UUID | No | FK to `project_sites` |
| `zone_id` | UUID | Yes | FK to `site_zones` (optional granularity) |
| `worker_type` | ENUM | No | `EMPLOYEE` or `CONTRACTOR_WORKER` |
| `worker_id` | UUID | No | Polymorphic FK to `employees` or `contractor_workers` |
| `work_assignment_id` | UUID | No | FK to `work_assignments` active on this date |
| `attendance_session_id` | UUID | Yes | FK to the source attendance session, if applicable |
| `trade_id` | UUID | No | FK to `trades` — what skill they provided |
| `hours_worked` | DECIMAL(6,2) | No | Number of regular hours worked |
| `regular_cost` | DECIMAL(12,2)| No | Calculated base cost |
| `overtime_cost` | DECIMAL(12,2)| No | Calculated overtime cost |
| `other_costs` | DECIMAL(12,2)| No | Allowances, daily compliance allocations (e.g., daily PF apportionment) |
| `total_cost` | DECIMAL(12,2)| No | Sum of regular + overtime + other |
| `cost_status` | ENUM | No | `ESTIMATED`, `ACTUAL_ATTENDANCE`, `RECONCILED_PAYROLL` |
| `payroll_item_id` | UUID | Yes | Link to the actual processed payroll item for employees |
| `created_at` | TIMESTAMP | No | Record creation time |
| `updated_at` | TIMESTAMP | No | Record update time |

#### Cost Status Lifecycle
- **`ESTIMATED`**: Based on projected schedules before actual attendance is fully finalized. (Used mostly for intra-day dashboards).
- **`ACTUAL_ATTENDANCE`**: Attendance session is COMPLETED. Cost is calculated based on exact hours and static rate parameters.
- **`RECONCILED_PAYROLL`**: At month-end, the actual processed payroll cost is apportioned across the month's allocations, ensuring the sum of daily allocations exactly matches the payroll run outlays.

### 2.2 `project_labour_budgets`

Stores the budgeted hours and costs for comparison against actuals.

| Column Name | Data Type | Nullable | Description |
|---|---|---|---|
| `id` | UUID | No | Primary Key |
| `organization_id` | UUID | No | Tenant isolation key |
| `project_id` | UUID | No | FK to `projects` |
| `period` | ENUM | No | `WEEKLY`, `MONTHLY`, `TOTAL` |
| `period_start` | DATE | Yes | Start date (if WEEKLY/MONTHLY) |
| `period_end` | DATE | Yes | End date (if WEEKLY/MONTHLY) |
| `trade_id` | UUID | Yes | FK to `trades`. If null, applies to overall project |
| `budgeted_hours` | DECIMAL(10,2)| No | Expected total hours |
| `budgeted_cost` | DECIMAL(14,2)| No | Expected total cost |
| `created_at` | TIMESTAMP | No | Record creation time |
| `updated_at` | TIMESTAMP | No | Record update time |

---

## 3. Cost Calculation Pipeline (Daily Job)

The daily calculation engine is a background worker built on BullMQ. It strictly separates data ingestion (attendance) from financial translation (costing).

### 3.1 Execution Strategy
- **Trigger**: Runs nightly (e.g., 02:00 AM) or triggered manually via API.
- **Scope**: Processes all `COMPLETED` `AttendanceSession` records for the previous day, or any historical day flagged for recalculation.
- **Idempotency**: Calculations are idempotent. Running the job twice for the same day simply recalculates and overwrites (or soft-deletes and recreates) the `ACTUAL_ATTENDANCE` allocation record.

### 3.2 Calculation Algorithm

For each completed attendance session, the pipeline performs the following:

#### Step 1: Context Extraction
Extract the `worker_id`, `project_id`, `site_id`, `zone_id`, and `trade_id` from the `WorkAssignment` associated with the attendance session.

#### Step 2: Rate Resolution
Determine the base rate and standard hours for the worker based on their `worker_type` and active compensation profile.

- **If Contractor Worker**:
  Look up the `ContractorWorker` agreement.
  Rate = `contractor_rate_per_day` or `contractor_rate_per_hour`.
  
- **If Direct Employee - Daily Wage**:
  Rate = `daily_rate`.
  Cost = `daily_rate * (hours_worked / standard_hours_per_day)`.
  
- **If Direct Employee - Hourly Wage**:
  Rate = `hourly_rate`.
  Cost = `hourly_rate * hours_worked`.
  
- **If Direct Employee - Monthly Salaried**:
  Because the exact working days in a month fluctuate (and LOPs aren't fully known until month-end), the daily run uses an approximation.
  Approximate Daily Rate = `(monthly_gross_salary / standard_working_days_in_month)`.
  Cost = `Approximate Daily Rate * (hours_worked / standard_hours_per_day)`.
  This produces a status of `ACTUAL_ATTENDANCE` which is subject to later reconciliation.

#### Step 3: Overtime Addition
Query the `Exceptions & Permissions` engine for any approved OT for this session.
- Find `attendance_permissions` linked to the session with `type = 'OVERTIME'` and `status = 'APPROVED'`.
- Retrieve `approved_minutes`.
- Calculate `overtime_cost = (approved_minutes / 60) * OT_rate`. (OT rate depends on statutory compliance rules effective on that date).

#### Step 4: Persist Allocation
Write the final computed values to the `labour_cost_allocations` table.

```mermaid
sequenceDiagram
    participant Cron as Scheduler
    participant Job as Cost Calculation Job
    participant DB as Database
    participant PR as Payroll Rules
    
    Cron->>Job: Trigger Daily Cost Job (Date = Yesterday)
    Job->>DB: Fetch COMPLETED AttendanceSessions
    loop For each Session
        Job->>DB: Fetch WorkAssignment & Profile
        Job->>PR: Request Rate (Effective Dated)
        PR-->>Job: Return Daily/Hourly Rate
        Job->>DB: Fetch Approved OT Exceptions
        Job->>Job: Compute Regular Cost & OT Cost
        Job->>DB: Upsert LabourCostAllocation (Status=ACTUAL_ATTENDANCE)
    end
```

---

## 4. Payroll Reconciliation (Month-End)

The daily calculation pipeline provides near-real-time visibility into project burn rates. However, true costs are only known once the monthly payroll is fully processed (accounting for exact statutory deductions, LOPs, bonuses, and precise month lengths).

### 4.1 Trigger
This process runs automatically when a `PayrollRun` reaches the `PROCESSED` status.

### 4.2 Reconciliation Logic

For every employee included in the `PayrollRun`:

1. **Calculate True Cost**: Total Gross Pay + Employer Statutory Contributions (e.g., Employer PF, ESI). This is the true burden of the employee for the month.
2. **Fetch Daily Allocations**: Retrieve all `LabourCostAllocation` records for this employee within the payroll period (where status is not yet `RECONCILED_PAYROLL`).
3. **Apportionment**:
   - Sum the `total_cost` of all daily allocations for the month (let's call this `Estimated_Total`).
   - For each daily allocation, calculate its weight: `Weight = allocation.total_cost / Estimated_Total`.
   - Update the daily allocation: `New_Total_Cost = True_Cost * Weight`.
4. **Update Status**: Set `cost_status = 'RECONCILED_PAYROLL'` and link `payroll_item_id`.

This ensures that the exact dollars spent on the employee during the month are accurately distributed across every Project, Site, and Zone they worked in, in exact proportion to their time and estimated effort.

---

## 5. Contractor Billing Integration

For `CONTRACTOR_WORKER` types, the allocations serve a slightly different purpose: they form the basis of accounts payable.

- Unlike direct employees, contractor workers do not go through the internal `PayrollRun`.
- The `LabourCostAllocation` records (aggregated by `contractor_id`) define the exact amount payable to the subcontractor for that period.
- **Proforma Invoices:** The system can generate a Proforma Invoice detailing all workers, trades, and hours provided by a contractor across all sites for a given month.
- The status of these records moves from `ACTUAL_ATTENDANCE` directly to an invoiced state when pushed to a billing module or ERP system.

---

## 6. Reporting Dimensions

The architecture guarantees high-dimensional reporting by capturing granular foreign keys on every allocation row.

### 6.1 Dimension: Cost by Project / Site / Zone
- **Query Strategy:** Group `labour_cost_allocations` by `project_id`, `site_id`, `zone_id`.
- **Use Case:** Project Managers need to see if the Foundation (Zone) at Tower A (Site) is burning budget faster than anticipated.

### 6.2 Dimension: Cost by Trade
- **Query Strategy:** Group by `trade_id`.
- **Use Case:** "How much did we spend on Carpenters vs. Electricians last week across the entire organization?"

### 6.3 Dimension: Cost by Worker Type (Direct vs Contractor)
- **Query Strategy:** Group by `worker_type`.
- **Use Case:** HR and Procurement assessing whether it is more cost-effective to hire direct labor or rely on subcontractors for upcoming phases.

### 6.4 Dimension: Budget vs. Actual
- **Query Strategy:** Join `labour_cost_allocations` (summed by period) with `project_labour_budgets`.
- **Use Case:** Executive dashboard showing real-time variance. Early warning system if `ACTUAL_ATTENDANCE` costs exceed `WEEKLY` budget mid-week.

---

## 7. Implementation Roadmap & Technical Details

### 7.1 NestJS Module Structure (`apps/api/src/labour-cost/`)

```text
labour-cost/
├── labour-cost.module.ts
├── controllers/
│   ├── labour-cost.controller.ts
│   └── project-budget.controller.ts
├── services/
│   ├── cost-calculation.service.ts
│   ├── payroll-reconciliation.service.ts
│   └── reporting.service.ts
├── jobs/
│   ├── daily-cost.processor.ts       (BullMQ Worker)
│   └── payroll-sync.processor.ts     (BullMQ Worker)
├── repositories/
│   ├── allocation.repository.ts
│   └── budget.repository.ts
└── dto/
    ├── generate-cost-report.dto.ts
    └── update-budget.dto.ts
```

### 7.2 Key Prisma Schema Definitions

```prisma
model LabourCostAllocation {
  id                    String    @id @default(uuid()) @db.Uuid
  organizationId        String    @map("organization_id") @db.Uuid
  date                  DateTime  @db.Date
  projectId             String    @map("project_id") @db.Uuid
  siteId                String    @map("site_id") @db.Uuid
  zoneId                String?   @map("zone_id") @db.Uuid
  workerType            WorkerType @map("worker_type")
  workerId              String    @map("worker_id") @db.Uuid
  workAssignmentId      String    @map("work_assignment_id") @db.Uuid
  attendanceSessionId   String?   @map("attendance_session_id") @db.Uuid
  tradeId               String    @map("trade_id") @db.Uuid
  
  hoursWorked           Decimal   @map("hours_worked") @db.Decimal(6,2)
  regularCost           Decimal   @map("regular_cost") @db.Decimal(12,2)
  overtimeCost          Decimal   @map("overtime_cost") @db.Decimal(12,2)
  otherCosts            Decimal   @map("other_costs") @db.Decimal(12,2)
  totalCost             Decimal   @map("total_cost") @db.Decimal(12,2)
  
  costStatus            CostStatus @map("cost_status")
  payrollItemId         String?    @map("payroll_item_id") @db.Uuid
  
  createdAt             DateTime  @default(now()) @map("created_at")
  updatedAt             DateTime  @updatedAt @map("updated_at")

  @@index([organizationId, date])
  @@index([projectId, siteId])
  @@index([workerId])
  @@map("labour_cost_allocations")
}
```

### 7.3 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/labour-cost/projects/:id/summary` | Retrieves aggregate cost vs budget. |
| `GET` | `/api/v1/labour-cost/allocations` | Query allocations with filters (date range, trade, site). |
| `POST`| `/api/v1/labour-cost/jobs/trigger-daily` | Admin endpoint to force a recalculation for a date. |
| `POST`| `/api/v1/labour-cost/budgets` | Upsert a project budget. |

### 7.4 Non-Functional Requirements & Security
- **Idempotency**: All cost recalculations must use a deterministic UPSERT matching `(organization_id, worker_id, date)`.
- **Tenant Isolation**: Handled via Prisma Middleware injecting `organization_id` into all queries.
- **Audit Logging**: Any manual modifications to budgets or cost overrides must log the actor, before/after states, and the reason.
- **Scalability**: For 10,000 workers, a daily run produces 10,000 rows. A year is ~3M rows. `organization_id` + `date` indexing is critical for report performance.
