# 02. Domain Architecture

This document defines the domain architecture of the Construction Workforce HRM SaaS. It maps out the bounded contexts, aggregate roots, inter-domain communication via events, and the immutable lifecycle of core entities.

## 1. Bounded Contexts

The system is designed as a modular monolith. Domains are strictly bounded to prevent spaghetti dependencies.

### 1.1 Platform
- **Description:** Core multi-tenancy, identity, and system-wide services.
- **Aggregate Roots:** `Organization`
- **Entities Owned:** `Organization`, `OrganizationMember`, `User`, `Branch`, `Department`, `AuditLog`, `Notification`
- **Events Emitted:** `organization.created`, `user.created`, `member.invited`, `member.joined`
- **Events Consumed:** `document.expiring`, `attendance.late_detected` (for notifications)

### 1.2 People
- **Description:** The master record of the workforce (both direct employees and contractors).
- **Aggregate Roots:** `Employee`, `Contractor`
- **Entities Owned:** `Employee`, `EmployeeProfile`, `EmploymentRecord`, `EmergencyContact`, `EmployeeDocument`, `EmployeeSkill`, `EmployeeCertification`, `EmployeeDevice`, `EmployeeFaceEnrollment`, `Contractor`, `ContractorWorker`, `ContractorDocument`
- **Events Emitted:** `employee.created`, `employee.status_changed`, `employee.face_enrolled`, `document.expiring`, `document.expired`, `contractor.created`
- **Events Consumed:** `onboarding.ready_for_work`

### 1.3 Construction
- **Description:** Project hierarchy, physical sites, and workforce assignments.
- **Aggregate Roots:** `Project`, `WorkAssignment`
- **Entities Owned:** `Project`, `ProjectSite`, `SiteLocation`, `SiteZone`, `WorkAssignment`, `WorkforceRequirement`, `Trade`, `Skill`, `Supervisor`
- **Events Emitted:** `project.status_changed`, `assignment.created`, `assignment.ended`, `assignment.transferred`, `site_location.updated`
- **Events Consumed:** `employee.status_changed`

### 1.4 Scheduling
- **Description:** Planning when workers are expected on site.
- **Aggregate Roots:** `Shift`, `Roster`
- **Entities Owned:** `Shift`, `ShiftRule`, `Roster`
- **Events Emitted:** `roster.published`, `roster.changed`
- **Events Consumed:** `assignment.created`, `leave.approved`

### 1.5 Attendance
- **Description:** Real-time capture of worker presence and breaks.
- **Aggregate Roots:** `AttendanceSession`
- **Entities Owned:** `AttendanceSession`, `AttendanceEvent`, `AttendanceException`, `SiteLocationPolicySnapshot`
- **Events Emitted:** `attendance.checked_in`, `attendance.checked_out`, `attendance.break_started`, `attendance.break_ended`, `attendance.late_detected`, `attendance.early_checkout_detected`, `attendance.missing_checkout_detected`, `attendance.overtime_detected`
- **Events Consumed:** `roster.published`, `site_location.updated`, `face.verified`

### 1.6 Workflow
- **Description:** Generic approval engine used across all other domains.
- **Aggregate Roots:** `ApprovalRequest`
- **Entities Owned:** `ApprovalRequest`, `ApprovalStep`, `ApprovalAction`, `AttendancePermission`, `WorkflowDefinition`, `WorkflowExecution`
- **Events Emitted:** `permission.created`, `permission.approved`, `permission.rejected`, `workflow.started`, `workflow.completed`
- **Events Consumed:** `attendance.late_detected`, `attendance.early_checkout_detected`, `attendance.overtime_detected`, `leave.requested`

### 1.7 Leave
- **Description:** Absence management.
- **Aggregate Roots:** `LeaveRequest`
- **Entities Owned:** `LeaveType`, `LeavePolicy`, `LeaveBalance`, `LeaveRequest`, `Holiday`
- **Events Emitted:** `leave.requested`, `leave.approved`, `leave.rejected`, `leave.cancelled`
- **Events Consumed:** `employee.created`

### 1.8 Payroll
- **Description:** Financial calculation of time worked, absences, and statutory components.
- **Aggregate Roots:** `SalaryStructure`, `PayrollRun`
- **Entities Owned:** `SalaryStructure`, `SalaryComponent`, `EmployeeSalary`, `OvertimeRecord`, `PayrollRun`, `PayrollItem`, `Payslip`
- **Events Emitted:** `payroll.calculation_started`, `payroll.calculated`, `payroll.approved`, `payroll.locked`, `payslip.generated`
- **Events Consumed:** `attendance.checked_out`, `permission.approved`, `leave.approved`

### 1.9 Compliance
- **Description:** Rules engine for statutory requirements.
- **Aggregate Roots:** `ComplianceRule`
- **Entities Owned:** `ComplianceRule`, `ComplianceRuleVersion`
- **Events Emitted:** `compliance.rule_updated`
- **Events Consumed:** None directly

### 1.10 Operations
- **Description:** Reporting, analytics, and daily tracking.
- **Aggregate Roots:** `DailyMuster`
- **Entities Owned:** `DailyMuster`, `LabourCostAllocation`
- **Events Emitted:** `muster.generated`, `cost.allocated`
- **Events Consumed:** `attendance.checked_in`, `attendance.checked_out`, `payroll.locked`

## 2. Core Domain Chain

Every other document in this architecture defers to this chain. It is the one relationship that must never be broken, denormalized away, or bypassed.

```mermaid
flowchart TD
    EMP["Employee / Contractor Worker"] -->|has| WA["Work Assignment"]
    WA -->|assigned to| PRJ["Project"]
    PRJ -->|contains| SITE["Site"]
    SITE -->|divided into| ZONE["Zone"]
    WA -->|reports to| SUP["Supervisor"]
    WA -->|scheduled via| ROS["Roster"]
    ROS -->|defines time in| SHF["Shift"]
    SHF -->|evaluated against| ATT["Attendance"]
    ATT -->|generates| EXC["Exception"]
    EXC -->|resolved by| PERM["Permission"]
    PERM -->|feeds into| PAY["Payroll"]
    PAY -->|calculates| COST["Project Labour Cost"]
```

### 2.1 The Links Explained
- **Employee → WorkAssignment:** FK `worker_ref` (either `employee_id` or `contractor_worker_id`). A worker can have multiple assignments over time, but usually one active at a given date.
- **WorkAssignment → Project/Site/Zone:** FKs `project_id`, `site_id`, `zone_id`. Places the worker geographically and financially.
- **WorkAssignment → Supervisor:** FK `supervisor_id`. Determines who approves their exceptions and leaves.
- **WorkAssignment → Roster:** FK `work_assignment_id` on the roster record.
- **Roster → Shift:** FK `shift_id`. The template defining expected hours.
- **Shift → Attendance:** Attendance evaluates the check-in time against the expected shift start to flag anomalies.
- **Attendance → Exception:** Any deviation from the shift rule generates an exception (FK `session_id`).
- **Exception → Permission:** A supervisor or HR must approve the exception (FK `exception_id`).
- **Permission → Payroll:** Approved exceptions (e.g., overtime, approved late) feed into payable time.
- **Payroll → ProjectLabourCost:** The finalized payout is apportioned back to the project (FK `project_id`, `work_assignment_id`).

**Why this must not be broken:** Bypassing this chain (e.g., trying to calculate project cost directly from attendance without going through payroll and permission) will result in paying for unapproved overtime or allocating costs that ignore statutory deductions and shift policies.

## 3. Aggregate Design

An Aggregate Root is the single point of entry for modifying its child entities.

### 3.1 Platform
- **Root: `Organization`**
  - **Children:** `OrganizationMember`, `Branch`, `Department`
  - **Rules:** Cannot create a branch without an active organization.

### 3.2 People
- **Root: `Employee`**
  - **Children:** `EmployeeProfile`, `EmergencyContact`, `EmployeeDocument`, `EmployeeSkill`, `EmployeeCertification`, `EmployeeDevice`, `EmployeeFaceEnrollment`, `EmployeeStatusHistory`
  - **Rules:** Status changes must validate all required documents are present.
- **Root: `Contractor`**
  - **Children:** `ContractorWorker`, `ContractorDocument`

### 3.3 Construction
- **Root: `Project`**
  - **Children:** `ProjectSite`, `SiteLocation`, `SiteZone`, `WorkforceRequirement`
- **Root: `WorkAssignment`**
  - **Children:** None (links to many roots). Effective-dated.

### 3.4 Scheduling
- **Root: `Shift`**
  - **Children:** `ShiftRule`
- **Root: `Roster`**
  - **Children:** None. Tied to worker/crew.

### 3.5 Attendance
- **Root: `AttendanceSession`**
  - **Children:** `AttendanceEvent`, `AttendanceException`
  - **Rules:** Events are append-only.

### 3.6 Workflow
- **Root: `ApprovalRequest`**
  - **Children:** `ApprovalStep`, `ApprovalAction`

### 3.7 Leave
- **Root: `LeaveRequest`**
  - **Children:** None directly, interacts with `LeaveBalance`.

### 3.8 Payroll
- **Root: `SalaryStructure`**
  - **Children:** `SalaryComponent`
- **Root: `PayrollRun`**
  - **Children:** `PayrollItem`, `Payslip`

### 3.9 Compliance
- **Root: `ComplianceRule`**
  - **Children:** `ComplianceRuleVersion`

## 4. Module Dependency Graph

```mermaid
flowchart TD
    Platform[Platform]
    People[People]
    Construction[Construction]
    Compliance[Compliance]
    Scheduling[Scheduling]
    Attendance[Attendance]
    Workflow[Workflow]
    Leave[Leave]
    Payroll[Payroll]
    Operations[Operations]

    Platform --> People
    Platform --> Construction
    Platform --> Compliance
    
    People --> Construction
    
    Construction --> Scheduling
    
    Scheduling --> Attendance
    Construction --> Attendance
    People --> Attendance
    
    Attendance --> Workflow
    Leave --> Workflow
    
    Attendance --> Payroll
    Leave --> Payroll
    Compliance --> Payroll
    
    Payroll --> Operations
    Construction --> Operations
```

**Dependency Rules:**
1. **No Circular Dependencies:** Strictly forbidden. Use domain events to decouple.
2. **Attendance** depends heavily on upstream configuration (shifts, geofences, faces).
3. **Payroll** aggregates data from Attendance, Leave, and Compliance.
4. **Operations (Labour Cost)** relies on finalized Payroll runs and Construction assignments.

## 5. Domain Events Catalog

Communication between domains is asynchronous via Redis (BullMQ).

| Event Name | Payload Shape | Producer | Consumers |
|---|---|---|---|
| `employee.created` | `{ id, orgId, type }` | People | Leave (init balance), Notification |
| `employee.status_changed` | `{ id, oldStatus, newStatus }` | People | Workflow, Construction (validate assignment) |
| `employee.face_enrolled` | `{ id, deviceId }` | People | Attendance (sync to edge) |
| `assignment.created` | `{ id, workerId, projectId, siteId }` | Construction | Scheduling (auto-roster), Eligibility |
| `assignment.ended` | `{ id, workerId, endDate }` | Construction | Scheduling (remove roster), Operations |
| `roster.published` | `{ ids[], dateRange }` | Scheduling | Attendance, Notification |
| `attendance.checked_in` | `{ sessionId, eventId, timestamp, siteId }` | Attendance | Operations (live headcount) |
| `attendance.checked_out` | `{ sessionId, eventId, timestamp }` | Attendance | Payroll (trigger eval) |
| `attendance.late_detected` | `{ sessionId, exceptionId, minutes }` | Attendance | Workflow (create permission req) |
| `attendance.overtime_detected`| `{ sessionId, exceptionId, minutes }` | Attendance | Workflow (create OT approval) |
| `permission.approved` | `{ exceptionId, type, status }` | Workflow | Attendance, Payroll |
| `leave.requested` | `{ requestId, employeeId, dates }` | Leave | Workflow |
| `leave.approved` | `{ requestId, employeeId }` | Workflow | Leave, Scheduling (update roster) |
| `payroll.calculated` | `{ runId, totalAmount }` | Payroll | Notification (review req) |
| `payroll.locked` | `{ runId }` | Payroll | Operations (cost allocation) |
| `document.expiring` | `{ docId, ownerId, daysLeft }` | People | Workflow, Notification |

## 6. Effective Dating Pattern

Anything that can change over time for a person or policy must preserve history using `effective_from` and `effective_to` dates. Never overwrite in place.

### Example: WorkAssignment

```json
[
  {
    "id": "wa_1",
    "worker_id": "emp_100",
    "project_id": "prj_A",
    "effective_from": "2026-01-01T00:00:00Z",
    "effective_to": "2026-06-30T23:59:59Z",
    "status": "CLOSED"
  },
  {
    "id": "wa_2",
    "worker_id": "emp_100",
    "project_id": "prj_B",
    "effective_from": "2026-07-01T00:00:00Z",
    "effective_to": "9999-12-31T23:59:59Z",
    "status": "ACTIVE"
  }
]
```
**Repository Pattern:** When updating an assignment, the repository:
1. Finds the current active record.
2. Updates its `effective_to` to `NOW - 1 sec` and sets `status` to `CLOSED`.
3. Inserts a new record with `effective_from` = `NOW`.

This applies strictly to: `WorkAssignment`, `EmploymentRecord`, `EmployeeSalary`, `SiteLocation`, `ComplianceRule`.

## 7. Historical Immutability

1. **Attendance Events:** `attendance_events` are append-only. A missed punch correction creates a new `attendance_events` row with source `MANUAL_CORRECTION` referencing the original anomaly, it never edits the `timestamp` of the original GPS ping.
2. **Payroll Compliance:** A `PayrollRun` stores the exact `ComplianceRuleVersion` ID that was active on the calculation date. If the government changes tax slabs retroactively, the locked payroll remains untouched; arrears are calculated in the next run.
3. **Site Geofences:** `SiteLocation` updates create a `SiteLocationPolicySnapshot`. If a worker's past attendance is re-evaluated, it uses the snapshot from that day, not the currently active geofence radius.

## 8. Employee Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> DRAFT : Record Created
    DRAFT --> ONBOARDING : Template Applied
    ONBOARDING --> PENDING_REQUIREMENTS : Steps incomplete
    PENDING_REQUIREMENTS --> READY_FOR_WORK : All mandatory complete
    READY_FOR_WORK --> ACTIVE : First Assignment & Check-in
    ACTIVE --> ON_NOTICE : Resignation/Termination initiated
    ON_NOTICE --> OFFBOARDED : Final settlement complete
    ON_NOTICE --> TERMINATED : Immediate dismissal
    ACTIVE --> TERMINATED : Immediate dismissal
    OFFBOARDED --> [*]
    TERMINATED --> [*]
```

- **Triggers:** Onboarding completion, HR action.
- **Guards:** Cannot transition to `READY_FOR_WORK` if `EligibilityEngine` returns `BLOCKED`. Cannot transition to `OFFBOARDED` if `AssetReturn` is incomplete.

## 9. Project Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> PLANNED : Contract signed
    PLANNED --> ACTIVE : Mobilization starts
    ACTIVE --> ON_HOLD : Funding issue / Dispute
    ON_HOLD --> ACTIVE : Resolved
    ACTIVE --> COMPLETED : Handover
    COMPLETED --> ARCHIVED : Financial closure
    ARCHIVED --> [*]
```

## 10. Offboarding Domain

Offboarding is a critical, multi-step workflow.

```mermaid
flowchart TD
    REQ[Exit Request / Notice] --> CHK[Exit Checklist]
    CHK --> ASSET[Asset Return]
    CHK --> ACCESS[Access Revocation]
    CHK --> HANDOVER[Knowledge Handover]
    ASSET --> SETTLE[Final Settlement Calculation]
    ACCESS --> SETTLE
    HANDOVER --> SETTLE
    SETTLE --> APR[Approval]
    APR --> PAY[Payout & Offboard]
```

- **ExitRequest:** Triggered by employee (resignation) or HR (termination). Establishes the `NoticePeriod`.
- **AssetReturn:** Validates that laptops, PPE, and IDs are returned (`status = RETURNED` or charged to settlement).
- **AccessRevocation:** System access (app login, site gate biometrics) is cut off on the last working day.
- **FinalSettlement:** Handled by Payroll domain. Calculates unpaid salary, encashable leave, deductions for unreturned assets, and statutory payouts (Gratuity).
