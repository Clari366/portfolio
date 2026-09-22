# 16. Permission Engine Specification

## 1. Architecture Overview

The Permission Engine provides a generic, reusable framework for evaluating and acting upon attendance exceptions. It is a critical layer sitting between the **Attendance Engine** (which passively records raw events and exceptions) and the generic **Approval Engine** (which routes requests to human approvers). 

When the Attendance Engine detects an exception (e.g., late arrival, early checkout, missed checkout), it generates an `AttendanceException` record. The Permission Engine then evaluates configured, organization-specific rules to determine how that exception should be handled.

The engine can output several deterministic actions based on its evaluation:
- `AUTO_APPROVE`: The system automatically grants the permission without human intervention.
- `ROUTE_SUPERVISOR`: A request is sent to the worker's immediate supervisor.
- `ROUTE_PROJECT_MANAGER`: A request is escalated to the PM.
- `ROUTE_HR`: A request is routed to HR.
- `MULTI_LEVEL`: A multi-tier approval chain is initiated.
- `REJECT`: The permission is automatically denied.
- `REVIEW_REQUIRED`: The system cannot determine the outcome automatically and drops it into a manual review queue.

This architecture ensures that the system scales. Without an automated, rule-based permission engine, managers at large construction sites (500+ workers) would spend hours every day manually clicking "Approve" for workers who are 5 minutes late due to gate queues.

## 2. Data Model

The Permission Engine requires the following tables to store state, configuration, and tracking metrics. In accordance with architecture guidelines, all tables include an `organization_id` column for tenant isolation.

### `attendance_permissions`
Stores the actual permission request arising from an exception or a manual correction.

| Column Name | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier for the permission. |
| `organization_id` | UUID | FK, NOT NULL | Tenant isolation. |
| `attendance_session_id` | UUID | FK, NOT NULL | Links to the workday session. |
| `attendance_exception_id` | UUID | FK, NULL | Links to the trigger exception (null for manual corrections). |
| `worker_type` | VARCHAR(50) | NOT NULL | Polymorphic type (`EMPLOYEE` or `CONTRACTOR_WORKER`). |
| `worker_id` | UUID | NOT NULL | Polymorphic ID. |
| `work_assignment_id` | UUID | FK, NOT NULL | The active assignment at the time of the event. |
| `permission_type` | ENUM | NOT NULL | See Permission Types below. |
| `reason` | TEXT | NULL | Reason provided by the worker or system. |
| `computed_minutes` | INT | NULL | Computed severity (e.g., 12 mins late). |
| `status` | ENUM | NOT NULL | `PENDING`, `AUTO_APPROVED`, `APPROVED`, `REJECTED`, `EXPIRED`, `CANCELLED` |
| `auto_approval_rule_id`| UUID | FK, NULL | Links to `permission_rules` if auto-approved. |
| `decided_by` | UUID | FK, NULL | Links to `users` if manually decided. |
| `decided_at` | TIMESTAMPTZ | NULL | Timestamp of decision. |
| `decision_notes` | TEXT | NULL | Justification for approval/rejection. |
| `approval_request_id` | UUID | FK, NULL | Link to the generic Approval Engine if routed. |
| `created_at` | TIMESTAMPTZ | NOT NULL | Creation timestamp. |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Last update timestamp. |

### `permission_policies`
Defines a set of rules for a specific permission type within an organization.

| Column Name | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier. |
| `organization_id` | UUID | FK, NOT NULL | Tenant isolation. |
| `permission_type` | ENUM | NOT NULL | E.g., `LATE`, `OVERTIME`. |
| `name` | VARCHAR(255)| NOT NULL | Human-readable name (e.g., "Standard Site Late Policy"). |
| `is_active` | BOOLEAN | NOT NULL | Whether this policy is currently active. |
| `priority` | INT | NOT NULL | Order of evaluation across policies. |
| `created_at` | TIMESTAMPTZ | NOT NULL | Creation timestamp. |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Last update timestamp. |

### `permission_rules`
Defines the atomic conditions evaluated within a policy. Multiple rules in a policy are typically evaluated using an implicit AND.

| Column Name | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier. |
| `organization_id` | UUID | FK, NOT NULL | Tenant isolation. |
| `policy_id` | UUID | FK, NOT NULL | Links to parent policy. |
| `rule_order` | INT | NOT NULL | Execution order for short-circuiting. |
| `condition_type` | ENUM | NOT NULL | `MINUTES_THRESHOLD`, `GPS_VERIFIED`, `FACE_VERIFIED`, `MONTHLY_COUNT`, `WEEKLY_COUNT`, `SHIFT_TYPE`, `PROJECT`, `SITE`, `WORKER_TYPE`, `CUSTOM`. |
| `operator` | ENUM | NOT NULL | `LTE`, `GTE`, `EQ`, `NEQ`, `BETWEEN`, `IN`. |
| `value` | JSONB | NOT NULL | Condition threshold (e.g., `{"max": 15}`). |
| `created_at` | TIMESTAMPTZ | NOT NULL | Creation timestamp. |

### `permission_policy_actions`
Defines the outcome when a policy's rules are successfully matched.

| Column Name | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier. |
| `policy_id` | UUID | FK, NOT NULL | Links to parent policy. |
| `action` | ENUM | NOT NULL | `AUTO_APPROVE`, `ROUTE_SUPERVISOR`, `ROUTE_PROJECT_MANAGER`, `ROUTE_HR`, `MULTI_LEVEL`, `REJECT`, `REVIEW_REQUIRED`. |
| `approval_chain_id` | UUID | FK, NULL | Used when routing to the approval engine. |
| `notify_worker` | BOOLEAN | NOT NULL | Default TRUE. Sends notification on decision. |
| `notify_supervisor`| BOOLEAN | NOT NULL | Default TRUE. |

### `permission_thresholds`
Tracks usage of permissions (like LATE) to enforce period-based caps (e.g., max 3 late arrivals per month).

| Column Name | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier. |
| `organization_id` | UUID | FK, NOT NULL | Tenant isolation. |
| `worker_type` | VARCHAR(50) | NULL | Optional: limits scope of threshold. |
| `worker_id` | UUID | NULL | Polymorphic ID. Null = org-wide default. |
| `permission_type` | ENUM | NOT NULL | E.g., `LATE`. |
| `period` | ENUM | NOT NULL | `MONTHLY`, `WEEKLY`. |
| `max_count` | INT | NOT NULL | Maximum allowed occurrences in period. |
| `max_minutes` | INT | NULL | Maximum cumulative minutes in period. |
| `current_count` | INT | NOT NULL | Current occurrences in the active period. |
| `current_minutes` | INT | NOT NULL | Current cumulative minutes in active period. |
| `period_start` | DATE | NOT NULL | Start date of current tracking period. |
| `created_at` | TIMESTAMPTZ | NOT NULL | Creation timestamp. |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Last update timestamp. |

## 3. Rule Evaluation Pipeline

The Permission Engine follows a deterministic pipeline to evaluate exceptions.

```mermaid
flowchart TD
    E[Exception Detected by Attendance Engine] --> L[Load PermissionPolicies for Org + Type]
    L --> SORT[Sort Policies by Priority ASC]
    
    SORT --> EVAL[Evaluate Next Policy Rules]
    
    EVAL --> R1{Rule 1 Match?}
    R1 -->|No| NEXT_POL[Go to Next Policy]
    R1 -->|Yes| R2{Rule 2 Match?}
    
    R2 -->|No| NEXT_POL
    R2 -->|Yes| R_ALL{All Rules Match?}
    
    R_ALL -->|No| NEXT_POL
    R_ALL -->|Yes| ACTION[Load Policy Action]
    
    NEXT_POL --> EVAL
    NEXT_POL -.->|No More Policies| DEFAULT[Execute Default Action: REVIEW_REQUIRED]
    
    ACTION --> CHOOSE{Action Type}
    
    CHOOSE -->|AUTO_APPROVE| AUTO[Mark Approved, Close Exception]
    CHOOSE -->|ROUTE_*| ROUTE[Create ApprovalRequest in Workflow Engine]
    CHOOSE -->|REJECT| REJ[Mark Rejected, Keep Exception Open]
    
    AUTO --> UPDATE[Update Permission Status & Thresholds]
    ROUTE --> UPDATE
    REJ --> UPDATE
    DEFAULT --> UPDATE
    
    UPDATE --> NOTIFY[Send Notifications]
```

### Evaluation Steps Detailed

1. **Step 1: Exception detected**: The Attendance Engine detects an exception (e.g., LATE, 12 minutes) and publishes an event.
2. **Step 2: Load Policies**: The Permission Engine queries all active `PermissionPolicy` records for `organization_id` and `permission_type = 'LATE'`.
3. **Step 3: Evaluate Rules in Priority Order**:
   - The engine iterates through policies based on `priority` ASC.
   - Within a policy, all `PermissionRule` conditions must evaluate to `TRUE` (implicit AND).
   - If any rule fails, evaluation moves to the next policy.
   - Example priority stack:
     - **Priority 1**: `IF late_minutes <= 15 AND gps_verified AND face_verified AND monthly_count < 3 THEN AUTO_APPROVE`
     - **Priority 2**: `IF late_minutes <= 30 AND gps_verified THEN ROUTE_SUPERVISOR`
     - **Priority 3**: `IF late_minutes <= 60 THEN ROUTE_HR`
     - **Priority 4**: Default fallback → `REJECT` or `REVIEW_REQUIRED`
4. **Step 4: Execute Action**: The first policy where all rules match determines the `PermissionPolicyAction`.
5. **Step 5: Update Status**: The `attendance_permissions` record is created (if not already existing) and its status is updated based on the action.
6. **Step 6: Route to Approval**: If the action requires human intervention (`ROUTE_*`, `MULTI_LEVEL`), the engine invokes the Generic Approval Engine to create an `ApprovalRequest` linked to this permission.
7. **Step 7: Send Notifications**: Alerts are dispatched via the Notification Engine based on policy config.

## 4. Auto-Approval Example

Auto-approval is the most critical feature of the Permission Engine, drastically reducing administrative overhead. The canonical example is the **Late Permission**.

Consider an organization that allows workers to be up to 15 minutes late, provided they are physically on-site, verified via facial recognition, and haven't abused the privilege this month.

**Policy Configuration Data:**
- `permission_type`: `LATE`
- `priority`: 10

**Rules:**
1. `condition_type: MINUTES_THRESHOLD`, `operator: LTE`, `value: {"max": 15}`
2. `condition_type: GPS_VERIFIED`, `operator: EQ`, `value: {"required": true}`
3. `condition_type: FACE_VERIFIED`, `operator: EQ`, `value: {"required": true}`
4. `condition_type: MONTHLY_COUNT`, `operator: LTE`, `value: {"max": 2}` (Meaning < 3)

**Action:**
- `action`: `AUTO_APPROVE`

**Execution Flow:**
- Worker checks in at 08:12 (Shift started at 08:00).
- Exception Engine detects LATE (12 minutes).
- Permission Engine runs the rules. 
- 12 <= 15 (Pass).
- Geofence result is `INSIDE` (Pass).
- Face result is `VERIFIED` (Pass).
- Engine checks `PermissionThresholds` for this worker. Current monthly count is 1. 1 <= 2 (Pass).
- All rules pass. Action `AUTO_APPROVE` is selected.
- Permission marked `AUTO_APPROVED`.
- `PermissionThresholds` current count incremented to 2.
- Worker notified. No manager intervention required.

If the admin decides to tighten policy, they simply update the JSON payload for the minutes threshold to `{"max": 10}`. No code deployment is needed.

## 5. Monthly Threshold Tracking

To prevent abuse of auto-approvals, the system tracks historical usage via the `permission_thresholds` table.

- **Tracking Granularity**: Tracked per worker (`worker_id`), per `permission_type`, per `period` (typically `MONTHLY`).
- **Metrics Tracked**:
  - Occurrences (`current_count`): How many times the permission was granted in the period.
  - Duration (`current_minutes`): Cumulative minutes (e.g., total minutes late this month).
- **Reset Logic**: 
  - Thresholds are implicitly reset at the boundary defined by `period_start` and the `period` enum.
  - A cron job runs daily at 00:01 to archive expired thresholds and initialize new ones for active workers, OR they are lazily initialized upon the first infraction of the new period.
- **Exceeding Thresholds**:
  - When evaluating rules, if a rule specifies `MONTHLY_COUNT LTE 3` and the worker's `current_count` is 3, the rule evaluates to `FALSE`.
  - The Permission Engine will then fall through to the next policy priority (e.g., `ROUTE_SUPERVISOR`).
  - This ensures that the 4th time a worker is late, even if under 15 minutes, it requires human manager approval.

**API for Thresholds**: `GET /api/v1/attendance/permissions/thresholds/:workerId` returns the current utilization against maximums, which can be displayed in the mobile app so the worker knows their remaining "allowance".

## 6. Exception → Permission → Approval Chain

This sequence diagram illustrates the lifecycle of a permission that requires manual approval.

```mermaid
sequenceDiagram
    participant AE as Attendance Engine
    participant PE as Permission Engine
    participant APP as Approval Engine
    participant MGR as Supervisor / Manager
    participant NOT as Notification Engine

    AE->>PE: Publish ExceptionEvent (e.g., LATE 45 mins)
    activate PE
    PE->>PE: Load Policies & Evaluate Rules
    PE->>PE: Rule matches ROUTE_SUPERVISOR
    PE->>PE: Create AttendancePermission (Status: PENDING)
    PE->>APP: Create ApprovalRequest(PermissionID)
    activate APP
    APP-->>PE: ApprovalRequest Created
    PE->>NOT: Notify Supervisor (Action Required)
    deactivate PE
    
    MGR->>APP: View Pending Requests in Approval Center
    MGR->>APP: Submit Decision (APPROVE, Reason)
    APP->>APP: Update ApprovalRequest Status
    APP->>PE: Publish ApprovalCompletedEvent(PermissionID, APPROVED)
    deactivate APP
    
    activate PE
    PE->>PE: Update AttendancePermission (Status: APPROVED)
    PE->>AE: Resolve AttendanceException
    PE->>NOT: Notify Worker (Decision: APPROVED)
    deactivate PE
```

## 7. Permission Types Detail

The `permission_type` enumeration covers all supported exception scenarios. Each behaves slightly differently.

1. **`LATE`**: Worker checked in after `shift_start + grace_period`. 
   - `computed_minutes` = `actual_checkin - (shift_start + grace_period)`.
   - Often auto-approved if within minor thresholds.
2. **`EARLY_CHECKOUT`**: Worker checked out before `shift_end - early_threshold`.
   - `computed_minutes` = `(shift_end - early_threshold) - actual_checkout`.
   - Usually requires supervisor approval to prevent wage theft.
3. **`MISSING_CHECKOUT`**: Auto-detected by a background job at the end of the shift/day when no checkout event is found.
   - Typically routed to the supervisor to verify if the worker was actually present until the end of the day.
4. **`ATTENDANCE_CORRECTION`**: Worker or Admin requests a change to historical attendance records (e.g., forgot to clock in).
   - Never auto-approved. Always routes to an authority.
5. **`OVERTIME`**: Detected when a worker stays significantly past `shift_end`.
   - Needs approval before it becomes payable OT.
6. **`BREAK_OVERRUN`**: Break duration exceeded the policy limit.
   - May result in pay deduction if unapproved.
7. **`MISSED_EVENT`**: An expected event (like a mandatory lunch break punch) was not recorded.

## 8. Correction Permission Flow

Attendance data is immutable (event-sourced). Errors must be corrected via permissions.

1. **Initiation**: Worker submits a correction request via mobile app, or Admin submits via web portal.
2. **Permission Creation**: An `ATTENDANCE_CORRECTION` permission is created. It includes the proposed new times (stored in the `reason` or a dedicated metadata JSON field).
3. **Evaluation**: The Permission Engine evaluates rules. Corrections are typically configured with a policy that strictly evaluates to `ROUTE_PROJECT_MANAGER` or `ROUTE_HR`. They are *never* auto-approved.
4. **Approval**: Upon approval by the designated authority, the Permission Engine notifies the Attendance Engine.
5. **Resolution**: The Attendance Engine appends new `OFFLINE_SYNCED` or `CORRECTION` events to the event stream. It *does not overwrite* the original bad events. The session is recalculated.
6. **Rejection**: If rejected, no changes are made. Original session stands.

## 9. OT Permission Flow

Overtime heavily impacts project labour costs, so it sits behind the Permission Engine.

1. **Detection**: A checkout event occurs at 19:00 for a shift ending at 17:00. The Exception Engine flags 120 minutes of potential OT.
2. **Permission Creation**: An `OVERTIME` permission is created with `computed_minutes: 120`.
3. **Evaluation**: Rules determine routing. Example policy: `IF OT_minutes < 60 AND supervisor_present THEN AUTO_APPROVE`. Otherwise `ROUTE_SUPERVISOR`.
4. **Approval**: The approver reviews the request. They can approve the full 120 minutes, or partially approve (e.g., "Only 60 minutes was authorized work, the rest was waiting for a ride"). The approved amount is recorded in `decision_notes` or a specific metadata field.
5. **Resolution**: An approved `OVERTIME` permission generates an `OvertimeRecord` with `approved_minutes`.
6. **Payroll Integration**: Only `approved_minutes` from the `OvertimeRecord` feeds into the payroll run.

## 10. Payroll Integration

The Permission Engine acts as the gatekeeper for pay deductions and bonuses.

When the Payroll Engine initiates a run (`CALCULATING` state):
1. It queries the `attendance_sessions` for the period.
2. For any sessions containing exceptions, it queries the `attendance_permissions` table.
3. **Late / Early Checkout / Break Overrun**: 
   - If `APPROVED` or `AUTO_APPROVED`: The time is excused. No Loss of Pay (LOP) deduction is applied for those minutes.
   - If `REJECTED`, `EXPIRED`, or `PENDING`: The policy deduction is applied (e.g., dock 0.5 days pay for being > 30 mins late).
4. **Overtime**:
   - Only `OVERTIME` permissions in `APPROVED` status are queried. The `approved_minutes` determine the OT pay calculation based on the worker's rate.
5. **Missing Checkout**:
   - If no correction was approved, payroll applies a penalty (e.g., treat as half-day or absent, per organization policy).

## 11. API Endpoints

### 1. List Permissions
`GET /api/v1/attendance/permissions`

**Query Parameters:**
- `status` (optional)
- `permission_type` (optional)
- `worker_id` (optional)
- `start_date`, `end_date` (optional)

**Response:**
```json
{
  "data": [
    {
      "id": "uuid-1234",
      "worker": {
        "id": "worker-uuid",
        "name": "John Doe",
        "type": "EMPLOYEE"
      },
      "permission_type": "LATE",
      "computed_minutes": 15,
      "status": "AUTO_APPROVED",
      "created_at": "2026-09-21T08:15:00Z"
    }
  ],
  "meta": {
    "total": 1,
    "page": 1
  }
}
```

### 2. Get Permission Details
`GET /api/v1/attendance/permissions/:id`
Returns full details including linked exception, session, and approval chain history.

### 3. Approve Permission (Manual)
`POST /api/v1/attendance/permissions/:id/approve`

**Request:**
```json
{
  "notes": "Approved due to heavy traffic on main highway.",
  "approved_minutes": 45 
}
```
*(Note: `approved_minutes` is optional and used primarily for partial OT approvals).*

**Response:** `200 OK`

### 4. Reject Permission (Manual)
`POST /api/v1/attendance/permissions/:id/reject`

**Request:**
```json
{
  "notes": "Unacceptable delay, no prior notice given."
}
```
**Response:** `200 OK`

### 5. List Policies
`GET /api/v1/attendance/permissions/policies`
Returns configured policies for the org.

### 6. Create Policy
`POST /api/v1/attendance/permissions/policies`

**Request:**
```json
{
  "permission_type": "LATE",
  "name": "Standard Site Late Policy",
  "priority": 10,
  "rules": [
    {
      "rule_order": 1,
      "condition_type": "MINUTES_THRESHOLD",
      "operator": "LTE",
      "value": { "max": 15 }
    }
  ],
  "action": {
    "action_type": "AUTO_APPROVE",
    "notify_worker": true
  }
}
```
**Response:** `201 Created`

### 7. Update Policy
`PUT /api/v1/attendance/permissions/policies/:id`
Updates rules, priorities, or actions for an existing policy.

### 8. Get Worker Thresholds
`GET /api/v1/attendance/permissions/thresholds/:workerId`

**Response:**
```json
{
  "data": [
    {
      "permission_type": "LATE",
      "period": "MONTHLY",
      "max_count": 3,
      "current_count": 1,
      "period_start": "2026-09-01"
    }
  ]
}
```

## 12. Error Codes

When interacting with the Permission Engine API, the following domain-specific error codes may be returned:

| Error Code | HTTP Status | Description | Solution |
|---|---|---|---|
| `PERM_NOT_FOUND` | 404 | The requested permission ID does not exist or belongs to another org. | Verify the ID and tenant context. |
| `PERM_ALREADY_RESOLVED` | 400 | Attempted to approve/reject a permission that is already `APPROVED` or `REJECTED`. | Refresh state in UI. |
| `PERM_CANNOT_APPROVE_OWN` | 403 | A manager attempted to approve their own permission request. | Reroute to next level approver. |
| `PERM_THRESHOLD_EXCEEDED` | 422 | Cannot force an auto-approval if the period threshold is maxed out. | Escalate to manual review. |
| `PERM_POLICY_NOT_FOUND` | 404 | Attempted to update/delete a policy that doesn't exist. | Verify policy ID. |
| `PERM_INVALID_RULE` | 400 | The JSON structure in the `value` field of a rule does not match the `condition_type` schema. | Review rule definition docs. |
