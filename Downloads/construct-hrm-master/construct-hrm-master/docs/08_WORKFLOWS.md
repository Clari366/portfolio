# 08. Workflow Architecture (Cross-Cutting)

This document defines the **generic workflow engine** that every domain-specific workflow (leave, permissions, OT, onboarding readiness, document expiry, V2 expenses) is built on, so the system never accumulates six bespoke approval implementations. Domain-specific instances of these patterns are detailed in their own docs (`18_PERMISSION_ENGINE.md`, `19_LEAVE_ENGINE.md`, `20_OVERTIME_ENGINE.md`, `08_ONBOARDING_ENGINE.md`).

## 8.1 The generic pattern

```mermaid
flowchart LR
    EVT[Domain Event] --> COND[Condition / Rule Evaluation]
    COND -->|matches| ACT[Action]
    ACT --> REQ[Approval Request Created]
    REQ --> CHAIN[Approval Chain]
    CHAIN --> DEC{Decision}
    DEC -->|approved| DONE[Approved: state updated, downstream notified]
    DEC -->|rejected| REJ[Rejected: state updated, requester notified]
    DEC -->|no action needed| AUTO[Auto-approved]
```

## 8.2 Domain Integration via Events (ApprovalCallbackHandler)

The Workflow Engine operates entirely asynchronously from the domain modules. It does not know what a "leave request" or an "attendance correction" is. It only knows about `ApprovalRequest` and `WorkflowEvent`.

Integration is achieved through the **ApprovalCallbackHandler** pattern:
1. **Initiation:** The domain module publishes a domain event via the message broker (Redis + BullMQ) with a specific topic (e.g., `leave.request.submitted`) and a payload.
2. **Workflow Creation:** The Workflow Engine consumes this event, creates an `ApprovalRequest` linked to the generic payload, and instantiates the configured approval chain.
3. **Execution:** As approvers act on the request, the Workflow Engine tracks state transitions (Pending → Level 1 Approved → Final Approved, or Rejected).
4. **Callback Notification:** Upon final decision (Approval or Rejection), the Workflow Engine publishes a generic callback event: `workflow.request.approved` or `workflow.request.rejected`.
5. **Domain Reaction:** The originating domain module (e.g., Leave Module) listens to this callback event, extracts the `entity_id` and `entity_type`, and performs the domain-specific business logic (e.g., updating leave balance, changing status to Approved).

This complete decoupling ensures the Workflow Engine can handle any approval process without modifying its core code when new modules are added.

## 8.3 Supported Workflow Events

Below is a comprehensive list of workflow event types supported by the system. These correspond to the `event_key` in the `workflow_definitions` table:

```text
# Leave & Absence
leave.request               leave.cancel

# Attendance & Time Tracking
attendance.correction.request
attendance.permission.auto_escalate
attendance.late             attendance.early_checkout
attendance.missing_checkout attendance.break_overrun

# Overtime & Payroll
overtime.approve            payroll.review

# Employee Lifecycle
employee.created            employee.ready_for_work
offboarding.initiate

# Assignments & Projects
assignment.created          assignment.ended
project.completed

# Compliance & V2
document.expiring           certificate.expiring (V2)
expense.submitted (V2)
```

## 8.4 Dynamic Approver Resolution

Approvers in the workflow definitions are typically defined by **Roles** (e.g., `SUPERVISOR`, `SITE_MANAGER`, `HR_MANAGER`), not by explicit user IDs. This allows a single generic workflow configuration to apply system-wide.

The Workflow Engine uses an **Approver Resolution Strategy** at runtime:
1. **Context Extraction:** When evaluating the next step in an approval chain, the engine identifies the subject of the request (the `employee_id`).
2. **Current Assignment Lookup:** It queries the `WorkAssignment` table for the employee's active assignment (`is_active = true` on the current date).
3. **Role Mapping:**
   - If the role is `SUPERVISOR`, it resolves the `supervisor_id` from the `WorkAssignment`.
   - If the role is `SITE_MANAGER`, it looks up the `Site` linked to the assignment, and finds the user holding the `SITE_MANAGER` role for that specific site.
   - If the role is `HR_MANAGER`, it queries the tenant's global HR users.
4. **Fallback:** If resolution fails (e.g., the employee has no active assignment, or the site has no manager), the workflow follows a configured escalation path, typically routing to a centralized fallback user (like an Admin).

## 8.5 Delegation Model

To prevent bottlenecks when managers are unavailable, the system supports a robust delegation model:

1. **Delegation Configuration:** An approver can define a delegation rule specifying a delegate `user_id`, a `start_date`, and an `end_date`.
2. **Runtime Substitution:** During Dynamic Approver Resolution (Section 8.4), after resolving the target approver (e.g., User A), the engine checks the `Delegation` table.
3. **Condition:** If the current date falls between User A's delegation `start_date` and `end_date`, the engine automatically substitutes the delegate (User B) as the active approver for that level.
4. **Audit Trail:** The `ApprovalRequest` record retains the original intended approver (User A) and notes that it was routed to the delegate (User B). When User B approves, the audit log records "Approved by User B on behalf of User A".

## 8.6 Actions

```text
create_permission     assign_approval     auto_approve
send_notification     block_assignment    create_task
generate_document     escalate            expire_request
```

## 8.7 Approval chain configuration

Every chain definition supports, per brief §16 and consistent with the market pattern observed in Keka's documented approval workflows (see `research/MARKET_RESEARCH.md` §2.2):

- **Approver** — a role (Supervisor, HR, Site Manager) resolved dynamically from the subject's current Work Assignment, not a hard-coded user.
- **Level / sequence** — ordered levels (e.g., Supervisor → HR).
- **Auto-approval condition** — a rule expression evaluated before any human is involved (see `18_PERMISSION_ENGINE.md` for the canonical late-permission example).
- **Escalation & timeout** — if a level does not act within a configured window, escalate to the next level or a configured fallback approver.
- **Replacement approver** — a temporary delegate when the primary approver is on leave/unavailable.

## 8.8 The Approval Center

A single unified inbox aggregates every pending `approval_requests` row across leave, permissions, OT, corrections, onboarding readiness, and (V2) expenses, scoped to what the logged-in user is authorized to act on (per `04_USER_ROLES.md` approval-authority column). This replaces the anti-pattern of a manager checking five separate modules for pending work.

## 8.9 Why this is one engine, not many

Per brief §56 ("never build unrelated approval systems per feature"): every new approval-requiring feature added after V1 (expenses, safety exceptions, contractor rate changes) is implemented as a new `event_key` + chain configuration on this same engine, not a new database table and new UI pattern. This is a hard architectural constraint carried into `39_WORKFLOW_ENGINE.md`, where the engine's execution semantics (idempotency, retry, audit) are specified in full.
