# 24. Workflow Engine Specification

This document provides a comprehensive, production-grade technical specification for the Backend Workflow Engine of the Construction Workforce HRM. This generic, centralized Approval Engine is responsible for handling routing, escalation, and delegation across all modules requiring approval workflows (Leave, Attendance Permissions, Overtime, Expenses, and Corrections). By decoupling approval routing logic from domain-specific business logic, this engine ensures consistency, maintainability, and extensibility across the entire platform.

This document extends the generic patterns defined in `07_WORKFLOWS.md` into concrete, implementable architecture for the backend development team. It replaces and deprecates any modular approval processes in favor of this single unified source of truth.

## 1. Architecture Overview

### 1.1 Core Principles

- **Single unified engine**: Every module that requires an approval (e.g., Leave, Overtime, Permission) uses this exact same engine. No domain-specific approval tables or bespoke state machines should be built.
- **Strict Decoupling**: The Workflow Engine has zero knowledge of domain rules (like leave balances or overtime calculations). It only knows about `ApprovalRequest`, `ApprovalStep`, `ApprovalPolicy`, and routing.
- **Event-Driven Domain Integration**: The Workflow Engine communicates with domain services via internal backend events (`approval.approved`, `approval.rejected`). The domain services react to these events to update their own states.
- **Dynamic Resolution**: Approvers are resolved dynamically at runtime (e.g., "Supervisor", "Project Manager") based on the employee's active `WorkAssignment`, rather than being hardcoded.
- **Delegation and Escalation**: The engine inherently supports Out-Of-Office (OOO) delegations and time-based auto-escalations.
- **Multi-Tenant**: Every table enforces `organization_id` isolation.

### 1.2 High-Level Component Diagram

```mermaid
flowchart TD
    subgraph Domain Services
        LS[LeaveService]
        PS[PermissionService]
        OS[OvertimeService]
    end

    subgraph Workflow Engine
        API[Workflow API / Controllers]
        WS[WorkflowService]
        AR[ApproverResolver]
        DEL[DelegationManager]
        ESC[EscalationCron]
    end
    
    subgraph Event Bus
        EB((NestJS EventEmitter))
    end
    
    LS -->|createRequest| WS
    PS -->|createRequest| WS
    OS -->|createRequest| WS
    
    API -->|approve/reject| WS
    WS -->|resolve target| AR
    AR -->|check OOO| DEL
    
    WS -->|emit| EB
    EB -->|approval.approved| LS
    EB -->|approval.rejected| PS
```

---

## 2. Data Model

The Workflow Engine relies on the following schema. All tables reside in the shared PostgreSQL database and include standard tenant isolation (`organization_id`) and audit fields.

### 2.1 ApprovalPolicy Table

Defines the template for how requests of a certain type are approved.

| Column | Type | Constraints / Description |
| :--- | :--- | :--- |
| `id` | `UUID` | Primary Key, auto-generated. |
| `organization_id` | `UUID` | Foreign Key to Organization. Mandatory. |
| `reference_type` | `VARCHAR(50)` | Enum: `LEAVE`, `PERMISSION`, `OVERTIME`, `EXPENSE`, `CORRECTION`. |
| `name` | `VARCHAR(255)` | Human-readable name for the policy (e.g., "Standard 2-Level Leave Policy"). |
| `steps_config` | `JSONB` | JSON array defining the ordered steps. (See details below). |
| `is_active` | `BOOLEAN` | Default `true`. Inactive policies are not used for new requests. |
| `created_at` | `TIMESTAMPTZ` | Timestamp of creation. |
| `updated_at` | `TIMESTAMPTZ` | Timestamp of last update. |

**Example `steps_config` Payload**:
```json
[
  {
    "step_order": 1,
    "approver_type": "SUPERVISOR",
    "is_parallel": false
  },
  {
    "step_order": 2,
    "approver_type": "ROLE",
    "target_role_id": "hr-admin-uuid",
    "is_parallel": true
  }
]
```

### 2.2 ApprovalRequest Table

Represents a single instance of a workflow initiated by an employee or system.

| Column | Type | Constraints / Description |
| :--- | :--- | :--- |
| `id` | `UUID` | Primary Key, auto-generated. |
| `organization_id` | `UUID` | Foreign Key to Organization. |
| `reference_type` | `VARCHAR(50)` | Enum: `LEAVE`, `PERMISSION`, `OVERTIME`, `EXPENSE`, `CORRECTION`. |
| `reference_id` | `UUID` | The ID of the domain record (e.g., the LeaveRequest ID). |
| `requester_id` | `UUID` | Foreign Key to Employee/User who initiated the request. |
| `status` | `VARCHAR(30)` | `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`, `EXPIRED`, `RETURNED_FOR_CORRECTION`. |
| `current_step_id` | `UUID` | FK to `ApprovalStep`, nullable. Points to the currently active step. |
| `policy_id` | `UUID` | FK to `ApprovalPolicy` used to generate this request. |
| `created_at` | `TIMESTAMPTZ` | Request creation time. |
| `updated_at` | `TIMESTAMPTZ` | Last modification time. |
| `version` | `INT` | Optimistic locking mechanism. |

*(Note: Optimistic locking can be implemented using a `version` integer column, incremented on every update).*

### 2.3 ApprovalStep Table

An instance of a required approval level within a specific `ApprovalRequest`. Multiple steps can be generated per request based on the policy.

| Column | Type | Constraints / Description |
| :--- | :--- | :--- |
| `id` | `UUID` | Primary Key. |
| `organization_id` | `UUID` | Foreign Key to Organization. |
| `approval_request_id` | `UUID` | Foreign Key to `ApprovalRequest`. |
| `step_order` | `INT` | 1-indexed execution order. Steps with the same order execute in parallel. |
| `approver_type` | `VARCHAR(30)` | `ROLE`, `SPECIFIC_USER`, `SUPERVISOR`, `PROJECT_MANAGER`, `DEPARTMENT_HEAD`. |
| `target_role_id` | `UUID` | FK to Role (if type is `ROLE`). Nullable. |
| `target_user_id` | `UUID` | FK to specific Employee/User (Resolved at generation time). Nullable if type is ROLE. |
| `status` | `VARCHAR(30)` | `PENDING`, `IN_PROGRESS`, `APPROVED`, `REJECTED`, `SKIPPED`, `DELEGATED`. |
| `decision_by` | `UUID` | FK to the user who actually made the decision. Nullable. |
| `decision_at` | `TIMESTAMPTZ`| When the decision was made. Nullable. |
| `notes` | `TEXT` | Optional comments provided by the approver. |
| `is_parallel` | `BOOLEAN` | Default `false`. If true, other steps with same `step_order` are active concurrently. |
| `created_at` | `TIMESTAMPTZ` | Step creation time. |
| `updated_at` | `TIMESTAMPTZ` | Last update time. |

### 2.4 ApprovalDelegation Table

Handles Out of Office (OOO) scenarios.

| Column | Type | Constraints / Description |
| :--- | :--- | :--- |
| `id` | `UUID` | Primary Key. |
| `organization_id` | `UUID` | Foreign Key to Organization. |
| `delegator_id` | `UUID` | FK to Employee going on leave. |
| `delegatee_id` | `UUID` | FK to Employee handling approvals. |
| `effective_from` | `DATE` | Start date (inclusive). |
| `effective_to` | `DATE` | End date (inclusive). |
| `reference_type_filter`| `VARCHAR[]` | Optional. If set, only delegates these types (e.g., `['LEAVE', 'ATTENDANCE']`). |
| `is_active` | `BOOLEAN` | Hard toggle for manual revocation. |
| `created_at` | `TIMESTAMPTZ` | Creation time. |

---

## 3. Workflow Lifecycle

The lifecycle of an Approval Request is strictly managed by a state machine implemented within the `WorkflowService`.

### 3.1 State Diagram

```mermaid
stateDiagram-v2
    [*] --> CREATED: Domain creates Request
    CREATED --> PENDING: Steps generated
    
    state PENDING {
        [*] --> RESOLVE_APPROVER
        RESOLVE_APPROVER --> IN_PROGRESS: Target resolved & notified
    }
    
    IN_PROGRESS --> APPROVED_STEP: Approver Approves
    IN_PROGRESS --> REJECTED: Approver Rejects
    IN_PROGRESS --> RETURNED_FOR_CORRECTION: Approver requests changes
    
    APPROVED_STEP --> IN_PROGRESS: Next step exists
    APPROVED_STEP --> APPROVED: Last step completed
    
    REJECTED --> [*]: Terminate & notify domain
    APPROVED --> [*]: Terminate & notify domain
    RETURNED_FOR_CORRECTION --> [*]: Pause workflow & notify requester
```

### 3.2 State Transition Logic
1. **Creation**: When a domain service (e.g., LeaveService) needs approval, it calls `WorkflowService.createRequest(...)`.
2. **Generation**: The engine looks up the active `ApprovalPolicy` for the `reference_type` and requester context. It generates `ApprovalStep` records in `PENDING` state.
3. **Activation**: The engine finds the step(s) with the lowest `step_order`. It transitions them to `IN_PROGRESS`, resolves the approver, and sends a notification.
4. **Progression**:
    - **Approve**: If a step is approved, the engine checks for remaining steps in the current `step_order`. If all parallel steps are approved, it activates the next `step_order`. If no steps remain, the `ApprovalRequest` becomes `APPROVED`.
    - **Reject**: Rejection of ANY step immediately marks the `ApprovalRequest` as `REJECTED`, terminating the chain.
    - **Return**: Marks the `ApprovalRequest` as `RETURNED_FOR_CORRECTION`. The requester must edit their original submission and resubmit, which resets the request to `PENDING` and regenerates steps.

### 3.3 State Action Definitions
- **APPROVED**: When all configured `ApprovalStep` entries for the policy have been successfully executed without any rejections, the master record hits this terminal state. A domain event is then emitted.
- **REJECTED**: The moment any user with requisite permissions evaluates an active step and rejects it, all sibling concurrent steps are `CANCELLED`, future steps remain `PENDING` (and are logically unreachable), and the entire workflow hits this terminal state.
- **RETURNED_FOR_CORRECTION**: Certain domains (like expenses) may permit users to fix mistakes without completely restarting the workflow. This state suspends progression, and waits on an external input.

---

## 4. Dynamic Approver Resolution

The `ApproverResolver` service executes precisely when a step transitions to `IN_PROGRESS`. We resolve JIT (Just In Time) to account for mid-workflow role changes, though for audit reasons, the resolved `target_user_id` is stamped onto the `ApprovalStep`.

### Resolution Strategies
- **SUPERVISOR**:
  1. Fetch the requester's active `WorkAssignment`.
  2. Traverse up to the `Supervisor` linked to that assignment/zone.
  3. Set `target_user_id` = supervisor's user ID.
- **PROJECT_MANAGER**:
  1. Fetch the requester's active `WorkAssignment`.
  2. Find the associated `Project`.
  3. Set `target_user_id` = Project's designated manager user ID.
- **DEPARTMENT_HEAD**:
  1. Fetch the requester's `Department`.
  2. Find the Department Head user ID.
- **ROLE**:
  1. Set `target_role_id` on the step. Any user possessing this role in the organization can approve. `target_user_id` remains NULL until someone actually claims/approves it.
- **SPECIFIC_USER**:
  1. `target_user_id` is explicitly mapped from the policy config.

### Resolution Fallbacks
If a dynamically resolved user is Inactive/Terminated or if no supervisor exists:
1. **Auto-Escalate**: Attempt to resolve the *Supervisor's Supervisor*.
2. **Fallback**: Route to the Tenant Admin (Organization Owner) with a system note: *"Auto-routed to admin due to missing supervisor for requester."*
3. **Failure State**: If absolutely no approver can be found, the system immediately sends a high-priority alert to HR/Admin, and places the workflow in a special queue indicating administrative attention is needed.

---

## 5. Delegation / Out of Office (OOO)

Delegation is evaluated *after* `ApproverResolver` resolves a specific `target_user_id`.

**Flow**:
1. `ApproverResolver` determines User A is the target.
2. `DelegationManager.checkDelegation(User A, Date.now(), reference_type)` is invoked.
3. Query `ApprovalDelegation` where `delegator_id = User A`, `is_active = true`, and current date is between `effective_from` and `effective_to`.
4. If delegation exists, and `reference_type_filter` allows this module:
    - Update the `ApprovalStep`'s `target_user_id` to User B (the delegatee).
    - Set `ApprovalStep.status = DELEGATED` momentarily, then create a cloned step for the delegatee, or update the step with `notes = 'Delegated automatically on behalf of User A'`. (Updating the target_user_id directly is preferred to keep step count clean).

This ensures that if a Supervisor goes on leave, their attendance approvals are transparently routed to their chosen delegate.
Importantly, delegates cannot re-delegate (i.e. User A delegates to User B, and User B delegates to User C -> this is blocked by standard validation).

---

## 6. Parallel Approvals

When a policy defines multiple steps with the same `step_order` and `is_parallel = true`.

**Execution Mechanics**:
- `step_order = 1` contains one step (Supervisor). Supervisor approves.
- `step_order = 2` contains two steps (HR, Finance).
- Both HR and Finance steps transition to `IN_PROGRESS` simultaneously.
- Notifications are fired to both.
- **Approval Condition**: The `ApprovalRequest` only advances to `step_order = 3` (or completes) when *both* steps are `APPROVED`.
- **Rejection Condition**: If Finance rejects, the entire `ApprovalRequest` is marked `REJECTED`. The HR step (if still `IN_PROGRESS`) is marked `CANCELLED`.
- **Concurrency Risks**: Both might approve at the exact same millisecond. This is guarded against by serializing updates to the `ApprovalRequest` record via row-level locks or optimistic version checks.

---

## 7. Escalation (V2 Design Hook)

To prevent workflows from stalling, a background Cron Job (e.g., BullMQ processor) checks for stagnant requests.

**Escalation Rules**:
- Job runs periodically (e.g., every hour).
- Queries `ApprovalStep` where `status = IN_PROGRESS` and `updated_at < NOW() - INTERVAL '48 HOURS'`.
- For each matching step:
    1. Determine the supervisor of the current `target_user_id`.
    2. Generate a new `ApprovalStep` for the supervisor.
    3. Mark the original step as `SKIPPED` with notes `Auto-escalated due to SLA breach`.
    4. Transition the new step to `IN_PROGRESS` and fire escalation notifications.

*(Note: The exact SLA threshold, e.g., 48 hours, will be configurable per policy in V2, but hardcoded or ENV-driven in V1).*
In the case of ROLE based assignments, escalation might involve notifying all Tenant Admins.

---

## 8. Domain Integration Pattern (NestJS)

The Workflow Engine is generic; it does not touch Leave Balances or modify timesheets directly. It interacts strictly via defined Interfaces and internal Events.

### 8.1 The Interface

Any module requesting workflow capabilities must implement:

```typescript
export interface ApprovalCallbackHandler {
  onApproved(requestId: string, referenceId: string, metadata: any): Promise<void>;
  onRejected(requestId: string, referenceId: string, reason: string): Promise<void>;
  onReturned?(requestId: string, referenceId: string, reason: string): Promise<void>;
}
```

### 8.2 NestJS Event Emitter Integration

When `WorkflowService` concludes a Request:

```typescript
// Inside WorkflowService.ts (upon final approval)
this.eventEmitter.emit(`approval.${reference_type.toLowerCase()}.approved`, {
    requestId: request.id,
    referenceId: request.reference_id,
    metadata: request.metadata
});
```

### 8.3 Domain Listener Example (Leave Module)

```typescript
@Injectable()
export class LeaveService implements ApprovalCallbackHandler {
  
  @OnEvent('approval.leave.approved')
  async onApproved(payload: {requestId: string, referenceId: string}) {
      const leaveRequest = await this.leaveRepo.findById(payload.referenceId);
      // 1. Update domain status
      leaveRequest.status = 'APPROVED';
      // 2. Deduct leave balance
      await this.balanceService.deduct(leaveRequest.employee_id, leaveRequest.days);
      await this.leaveRepo.save(leaveRequest);
  }

  @OnEvent('approval.leave.rejected')
  async onRejected(payload: {requestId: string, referenceId: string, reason: string}) {
      // Mark leave as rejected, do not deduct balance
      await this.leaveRepo.updateStatus(payload.referenceId, 'REJECTED', payload.reason);
  }
}
```

This strict boundary guarantees that the `WorkflowService` never becomes a monolithic god-class containing logic for every HRM module.

---

## 9. Notifications

Notifications are dispatched asynchronously (via BullMQ) to avoid blocking HTTP responses.

| Trigger Event | Recipient | Content / Action |
| :--- | :--- | :--- |
| Step becomes `IN_PROGRESS` | `target_user_id` or `target_role_id` | "You have a new [Type] approval request from [Requester]." Link to unified inbox. |
| Request `APPROVED` | `requester_id` | "Your [Type] request has been fully approved." |
| Request `REJECTED` | `requester_id` | "Your [Type] request was rejected by [Approver]. Reason: [Notes]" |
| Request `RETURNED` | `requester_id` | "Your [Type] request requires changes. Remarks: [Notes]" |
| SLA Warning (Cron) | `target_user_id` | "Reminder: Action required on [Type] request. Auto-escalation in 24 hours." |

These are translated via a Notification Engine into Push/Email/SMS as needed.

---

## 10. API Endpoints

The API is exposed primarily to power the Unified Inbox ("My Approvals") in the frontend application.

### 10.1 Administrative APIs
- `POST /api/v1/approvals/policies` — Create a new approval policy.
- `GET /api/v1/approvals/policies` — List policies for the tenant.
- `PUT /api/v1/approvals/policies/:id` — Update existing policy.

### 10.2 Inbox APIs
- `GET /api/v1/approvals/pending`
  - Fetches all `ApprovalRequest` records where the current user is the resolved approver (either by `target_user_id`, via an active Delegation, or possessing the requested `target_role_id`).
  - Supports filtering by `reference_type`.
  - Pagination limits to 50 results per page.

### 10.3 Action APIs
- `POST /api/v1/approvals/:stepId/approve`
  - Body: `{ "notes": "Looks good" }`
  - Effect: Marks step as APPROVED, advances workflow.
- `POST /api/v1/approvals/:stepId/reject`
  - Body: `{ "reason": "Insufficient balance" }`
  - Effect: Marks step as REJECTED, terminates request.
- `POST /api/v1/approvals/:stepId/return`
  - Body: `{ "reason": "Attach medical certificate" }`
  - Effect: Pauses workflow, sends back to requester.

### 10.4 Delegation API
- `POST /api/v1/approvals/delegate`
  - Body: `{ "delegatee_id": "uuid", "effective_from": "2026-10-01", "effective_to": "2026-10-15", "types": ["LEAVE", "OVERTIME"] }`
- `DELETE /api/v1/approvals/delegate/:id`
  - Effect: Prematurely revokes a delegation.

---

## 11. Concurrency, Idempotency, and Security

Because multiple users might interact with the system simultaneously, the Workflow Engine must be rock-solid against race conditions.

### 11.1 Database Transactions
Every state transition (e.g., approving a step, advancing to the next step) must occur within a single ACID compliant PostgreSQL transaction.
If the step update succeeds but the `ApprovalRequest` progression fails, the entire operation rolls back.

### 11.2 Optimistic Locking
To prevent double-clicking or two HR admins approving the same `ROLE`-based step simultaneously:
- Rely on `status` constraints: `UPDATE approval_step SET status = 'APPROVED' WHERE id = :stepId AND status = 'IN_PROGRESS'`.
- Using `version` incrementation: `UPDATE approval_request SET version = version + 1 WHERE id = :reqId AND version = :oldVersion`.
- If 0 rows are affected, it means the step was already processed (or cancelled), and a `409 Conflict` is returned to the client.

### 11.3 Authorization (Security)
Before applying an action on a step, the engine asserts that the `userId` extracted from the JWT satisfies at least ONE of the following:
1. `userId` exactly matches `ApprovalStep.target_user_id`.
2. `userId` possesses the `role_id` matching `ApprovalStep.target_role_id`.
3. `userId` is the active delegatee for the original `target_user_id`.
4. `userId` has the global `approval.override` permission (used by Org Admins in emergency cases).

### 11.4 Idempotency
Clients can send idempotency keys (e.g., `X-Idempotency-Key` header) for critical approval POST requests. The middleware traps the key in Redis for 24 hours. A duplicated request with the same key returns the cached successful response without re-triggering the state machine or emitting duplicate domain events.

---

## 12. Performance and Data Lifecycle

### 12.1 Indexing Strategy
To ensure quick rendering of the global Unified Inbox, indexes are placed on:
- `approval_step(target_user_id)`
- `approval_step(target_role_id)`
- `approval_step(status)`

### 12.2 Purging and Archiving
- Approvals older than 3 years will be archived into an S3 bucket or cold storage DB in V2.
- The `ApprovalStep` table will grow quite large. Proper table partitioning on `created_at` (by year or quarter) should be implemented.

---

## 13. Summary

By strictly separating the **Approval Engine** from the **Domain Logic**, the Construction Workforce HRM ensures that any new module requiring authorization (e.g., V2 Expenses, V3 Rate Changes) only needs to define a configuration payload and implement a callback listener. The complexities of parallel approvals, hierarchical resolution, out-of-office delegation, and SLA escalations are solved centrally, exactly once, ensuring a highly scalable and stable backend foundation.

(End of Document)
