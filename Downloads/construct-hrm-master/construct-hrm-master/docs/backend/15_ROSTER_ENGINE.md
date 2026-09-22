# 15. Roster Engine

## 1. Architecture Overview

The Roster Engine is the core scheduling component of the Construction Workforce HRM SaaS. It bridges the gap between generic **Shift Templates** (which define "what" a shift is, e.g., 09:00 to 18:00) and **Attendance Sessions** (the actual realization of work). 

Rosters are schedule instances that assign specific shifts to specific workers on specific dates. A fundamental architectural rule is that shift templates (`Shift`) are entirely separate from roster entries (`RosterEntry`). A shift defines the bounds and rules (grace periods, late marks, overtime boundaries) as detailed in `11_SHIFT_ENGINE.md`, whereas the roster answers the question: "Is John expected to be at Site A on Tuesday for the Morning Shift?"

The roster operates on a strict lifecycle: `DRAFT` → `PUBLISHED` → `LOCKED`. This ensures predictability for workers (they know their schedules once published) and historical immutability for compliance and payroll (schedules cannot be retroactively altered after the fact to cover up compliance breaches).

Key principles:
- **Separation of Definition and Assignment**: Shifts define the timeframe; Rosters define the schedule.
- **State-Driven**: Mutations are controlled by the roster's lifecycle state.
- **Conflict Prevention**: Pre-flight checks prevent double-booking, assigning on approved leave, or assigning without valid site access.
- **Extensibility**: Designed to support complex V2 features like shift swapping and open shifts seamlessly.

## 2. Data Model

The data model for the Roster Engine enforces tenant isolation (via `organization_id`) and relies heavily on foreign keys to link to the broader domain model described in `06_DOMAIN_MODEL.md`.

### `rosters`

The parent entity defining a scheduling period for a specific site or project.

| Column | Type | Constraints / Rules | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PRIMARY KEY | Unique identifier for the roster. |
| `organization_id` | UUID | NOT NULL | Tenant boundary. |
| `name` | VARCHAR(100) | NOT NULL | Human-readable name, e.g., 'Week 38 - Site A - Masons'. |
| `project_id` | UUID | FK to `projects`, NOT NULL | The project this roster applies to. |
| `site_id` | UUID | FK to `project_sites`, NOT NULL | The specific site. |
| `period_start` | DATE | NOT NULL | The first date covered by this roster. |
| `period_end` | DATE | NOT NULL | The last date covered by this roster. |
| `status` | VARCHAR(20) | Enum: DRAFT, PUBLISHED, LOCKED | The current lifecycle state. |
| `published_at` | TIMESTAMPTZ | NULLABLE | When the roster transitioned to PUBLISHED. |
| `published_by` | UUID | FK to `users`, NULLABLE | Who published the roster. |
| `locked_at` | TIMESTAMPTZ | NULLABLE | When the roster transitioned to LOCKED. |
| `created_by` | UUID | FK to `users`, NOT NULL | Who initially created the draft. |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Record creation timestamp. |
| `updated_at` | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Last update timestamp. |

### `roster_entries`

The granular assignment of a worker to a shift on a specific date.

| Column | Type | Constraints / Rules | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PRIMARY KEY | Unique identifier for the entry. |
| `organization_id` | UUID | NOT NULL | Tenant boundary. |
| `roster_id` | UUID | FK to `rosters`, NOT NULL | Link to parent roster. |
| `worker_type` | VARCHAR(30) | Enum: EMPLOYEE, CONTRACTOR_WORKER | Polymorphic type for the worker. |
| `worker_id` | UUID | NOT NULL | Polymorphic ID. |
| `work_assignment_id` | UUID | FK to `work_assignments`, NOT NULL | The active assignment authorizing this work. |
| `shift_id` | UUID | FK to `shifts`, NOT NULL | The specific shift assigned. |
| `date` | DATE | NOT NULL | The calendar date of the assignment. |
| `status` | VARCHAR(30) | Enum: SCHEDULED, ON_LEAVE, HOLIDAY, ABSENT, SWAP_PENDING, SWAPPED | The state of this specific entry. |
| `replacement_worker_id`| UUID | NULLABLE | Polymorphic ref to replacement worker if swapped. |
| `notes` | TEXT | NULLABLE | Supervisor notes or instructions. |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Record creation timestamp. |
| `updated_at` | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Last update timestamp. |

### `roster_templates`

Used for recurring schedule definitions to auto-generate future rosters.

| Column | Type | Constraints / Rules | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID | PRIMARY KEY | Unique identifier for the template. |
| `organization_id` | UUID | NOT NULL | Tenant boundary. |
| `name` | VARCHAR(100) | NOT NULL | E.g., 'Standard Weekly Rotation'. |
| `project_id` | UUID | FK to `projects`, NOT NULL | |
| `site_id` | UUID | FK to `project_sites`, NOT NULL | |
| `recurrence_type` | VARCHAR(30) | Enum: WEEKLY, BIWEEKLY, MONTHLY, CUSTOM | How often the pattern repeats. |
| `shift_pattern` | JSONB | NOT NULL | Mapping of days (1-7) to `shift_id` or 'OFF'. |
| `auto_generate` | BOOLEAN | NOT NULL, DEFAULT FALSE | Whether a cron job should generate rosters from this. |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | |
| `updated_at` | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | |

## 3. Roster Lifecycle

The lifecycle of a roster guarantees that schedules are modifiable while in planning, visible once confirmed, and immutable once historically relevant.

```mermaid
stateDiagram-v2
    [*] --> DRAFT: Created (Manual/Template/API)
    
    state DRAFT {
        [*] --> EditEntries
        EditEntries --> ResolveConflicts
        ResolveConflicts --> EditEntries
    }
    
    DRAFT --> PUBLISHED: publish()
    note on link: Validates no conflicts.\nMust have >= 1 entry.
    
    state PUBLISHED {
        [*] --> NotifyWorkers
        NotifyWorkers --> ActiveModifications
        ActiveModifications --> NotifyAffectedWorkers
    }
    
    PUBLISHED --> LOCKED: lock()
    note on link: Triggered automatically\nafter period_start,\nor manually.
    
    LOCKED --> [*]
```

### State Transition Guards

**DRAFT → PUBLISHED:**
- **Guard 1: Not Empty.** The roster must contain at least one `roster_entry`.
- **Guard 2: No Unresolved Conflicts.** A pre-flight conflict detection (see section 5) must pass cleanly. Any double-bookings or leave overlaps must be resolved.
- **Guard 3: Active Assignments.** All workers must have a valid, active `work_assignment` covering the `period_start` to `period_end` dates.

**Modifications in PUBLISHED state:**
- Allowed, but constrained.
- Adding, updating, or removing an entry in a `PUBLISHED` roster immediately triggers an incremental notification to the specific affected worker(s).
- Pre-flight conflict checks still apply.

**PUBLISHED → LOCKED:**
- **Guard 1: Temporal Constraint.** A roster cannot be locked before its `period_start` date has passed.
- **Guard 2: Automated Lock.** A background job automatically locks rosters once their `period_end` has passed (e.g., locking Week 38 on the Monday of Week 39).

**Modifications in LOCKED state:**
- Strictly forbidden. No `roster_entries` can be modified.
- If an employee worked a different shift than scheduled on a locked roster, this is resolved via an `attendance_correction` workflow which creates a trailing exception record, preserving the historical roster intact (see Architectural Rule 3).

## 4. Roster Generation

Rosters can be constructed through multiple avenues, supporting both small-scale precise scheduling and massive bulk allocations.

### Manual Generation
An admin or supervisor creates a `DRAFT` roster and adds entries one by one via the UI. Best for small crews or highly irregular ad-hoc scheduling.

### Bulk Generation
An admin selects a group of workers (e.g., "All Electricians at Site A"), selects a date range, and assigns a specific shift to all of them at once. The engine performs a matrix insertion of `roster_entries`.

### Template-Based Generation
Driven by `roster_templates`. A cron job (or manual trigger) reads the `shift_pattern` JSON. 
Example JSON structure for a standard Mon-Sat 9-5 with Sunday off:
```json
{
  "1": "shift_uuid_for_9_to_5",
  "2": "shift_uuid_for_9_to_5",
  "3": "shift_uuid_for_9_to_5",
  "4": "shift_uuid_for_9_to_5",
  "5": "shift_uuid_for_9_to_5",
  "6": "shift_uuid_for_9_to_5",
  "7": "OFF"
}
```
The engine resolves the days of the week for the target period and generates the entries.

### API Triggered
External systems or advanced UI bulk actions can call:
`POST /api/v1/rosters/:id/generate`
Payload:
```json
{
  "template_id": "uuid",
  "date_range": { "start": "2026-10-01", "end": "2026-10-07" },
  "workers": [
    { "worker_id": "uuid", "worker_type": "EMPLOYEE" }
  ]
}
```

## 5. Conflict Detection

The system strictly guards against impossible or non-compliant schedules. Conflict detection runs synchronously during manual entry, during bulk generation, and immediately prior to the `PUBLISHED` transition.

The Conflict Engine evaluates:
1. **Double Booking:** Worker assigned to two different overlapping shifts on the same `date` (across *any* roster, not just the current one).
2. **Leave Overlap:** Worker is scheduled on a date where they have an approved `leave_request`.
3. **Holiday Overlap:** Worker is scheduled on an organizational or site `holiday` (may yield a warning rather than a hard block, depending on tenant configuration).
4. **Assignment Missing/Invalid:** Worker lacks an active `work_assignment` for the target `site_id` on the target `date`.
5. **Shift Mismatch:** Worker is scheduled for a shift that contradicts the default shift bound to their `work_assignment` (yields a warning).
6. **Compliance Breach:** (e.g., insufficient rest between shifts — 11 hours minimum). Requires reading the previous day's late shift.

Conflicts are returned as a structured array so the UI can present them for resolution:
```json
[
  {
    "type": "LEAVE_OVERLAP",
    "worker_id": "uuid",
    "date": "2026-10-05",
    "message": "Worker is on approved Annual Leave."
  }
]
```

## 6. Publication and Notification

Publishing a roster transitions it from a planning artifact to an operational mandate.

**Endpoint:** `POST /api/v1/rosters/:id/publish`

**Workflow Actions:**
1. State changes `status = 'PUBLISHED'`, `published_at = NOW()`.
2. The Notification Engine (`38_NOTIFICATION_ENGINE.md`) is invoked.
3. **Worker Notifications:**
   - Push Notification: "Your schedule for Week 38 at Site A is now available."
   - The worker's mobile app "My Schedule" view is populated.
4. **Supervisor Notifications:**
   - Supervisors assigned to the relevant site/zone receive a digest: "Roster Week 38 published. 45 workers scheduled."
5. **Incremental Updates:** If a `roster_entry` is added or modified *after* publication, a targeted notification is immediately sent only to the affected worker.

## 7. Leave Integration

The Roster Engine and Leave Engine are tightly coupled to prevent scheduling conflicts and maintain accurate workforce visibility.

- **Pre-emptive Check:** When generating a roster, if an approved leave exists for a worker on a given date, the engine automatically skips creating a `SCHEDULED` entry, or creates an entry with `status = 'ON_LEAVE'` based on tenant preference.
- **Reactive Update (Leave Approved):** When a pending `leave_request` is approved by a manager, a webhook/event triggers the Roster Engine. The engine scans all `PUBLISHED` and `DRAFT` rosters for the leave dates. Any matching `roster_entries` are updated to `status = 'ON_LEAVE'`.
- **Reactive Update (Leave Cancelled):** If an approved leave is subsequently cancelled, the corresponding roster entries are restored to `status = 'SCHEDULED'`.
- **Leave Validation:** The leave request flow queries the roster to warn managers if they are approving leave for a period where the worker is heavily scheduled for critical tasks.

## 8. Attendance Integration

The Attendance Engine (see `13_ATTENDANCE_ENGINE.md`) relies on the Roster Engine to determine what is *expected* of a worker on a given day. This comparison of "Expected" vs "Actual" drives all exceptions and compliance rules.

When a worker performs an attendance action (e.g., CHECK_IN), the Attendance Engine performs the following resolution:
1. **Roster Check:** Queries `roster_entries` for `worker_id` and `date = TODAY` where `status = 'SCHEDULED'`.
   - If found: This dictates the expected `shift_id` and expected `site_id`.
2. **Fallback to Assignment:** If no roster entry exists, queries `work_assignments` for the worker's active assignment.
   - If found: Uses the default `shift_id` attached to the assignment.
3. **Unscheduled Exception:** If neither exists, the attendance is flagged as an `UNSCHEDULED` exception, requiring supervisor review via the Permission Engine.

This strict dependency guarantees that Late/Early/Overtime calculations use the precise rules of the shift the worker was actually scheduled to work, not just a generic default.

## 9. Shift Swap (V2)

In V2, workers can request to swap shifts with eligible peers. This process leverages the generic Approval Engine.

1. **Initiation:** Worker A views their schedule and selects an entry to swap. They propose Worker B.
2. **Data Creation:** A `shift_swaps` record is created linking Worker A's entry, Worker B, the date, and setting `status = 'PENDING'`. Worker A's `roster_entry.status` becomes `SWAP_PENDING`.
3. **Approval:** A workflow definition dictates if this requires supervisor approval or is auto-approved (if skill/trade match).
4. **Execution:** On approval:
   - Worker A's entry `status` = `SWAPPED`.
   - Worker B receives a new `roster_entry` for the shift.
   - Notifications are dispatched.

## 10. Open Shift (V2)

For dynamic sites, supervisors can create unassigned shifts.

1. **Creation:** An entry is created with a `shift_id` and `date`, but a null `worker_id`, marked as an `open_shift`.
2. **Visibility:** Broadcast to eligible workers (matching `trade_id` and `site_id` assignments).
3. **Claiming:** Workers claim the shift via the mobile app.
4. **Fulfillment:** Depending on policy, it's either first-come-first-served (immediately assigns `worker_id` and becomes a standard `roster_entry`) or requires supervisor approval.

## 11. Roster Views

The frontend heavily relies on materialized views of the roster data, structured for different personas.

- **Worker View (My Schedule):**
  - `GET /api/v1/rosters/my-schedule?start=2026-10-01&end=2026-10-31`
  - Returns a chronological list of `roster_entries` for the authenticated worker, merging in leave statuses and holiday data.
- **Supervisor View (Team Schedule):**
  - `GET /api/v1/rosters/team-schedule?start=...&end=...`
  - Returns entries grouped by date, then by worker, for all workers under the supervisor's `site_id`/`zone_id` scope.
- **Site Admin View:**
  - `GET /api/v1/rosters?site_id=UUID&start=...&end=...`
  - A matrix view (Workers on Y-axis, Dates on X-axis) showing shift assignments, gaps, and leave blocks.

## 12. Manpower from Roster

The Roster Engine is the source of truth for **Planned Manpower**. This is critical for workforce planning (V2/V3).

By aggregating `roster_entries` for a specific date and site, grouping by the worker's `trade_id` (via their `work_assignment`), the system computes the exact planned headcount per trade per shift.

This data is exposed via:
`GET /api/v1/rosters/summary?site_id=UUID&date=2026-10-15`

The response is compared against the `workforce_requirements` table (which defines the theoretical need, e.g., "We need 50 Masons today"). The delta represents projected shortages, allowing supervisors to initiate Open Shifts or request transfers before the shift begins.

## 13. API Endpoints

A comprehensive suite of REST endpoints manages the roster lifecycle.

| Method | Endpoint | Description | Request Body / Params |
| :--- | :--- | :--- | :--- |
| POST | `/api/v1/rosters` | Create a new DRAFT roster. | `{ name, project_id, site_id, period_start, period_end }` |
| GET | `/api/v1/rosters` | List rosters (filtered). | `?site_id=x&status=y` |
| GET | `/api/v1/rosters/:id` | Get roster details & entries. | |
| PUT | `/api/v1/rosters/:id` | Update roster metadata. | `{ name, status }` |
| DELETE| `/api/v1/rosters/:id` | Delete a DRAFT roster. | |
| POST | `/api/v1/rosters/:id/entries` | Add an entry manually. | `{ worker_id, worker_type, shift_id, date, work_assignment_id }` |
| PUT | `/api/v1/rosters/entries/:id` | Update an entry (DRAFT or PUB). | `{ shift_id, date }` |
| DELETE| `/api/v1/rosters/entries/:id` | Remove an entry. | |
| POST | `/api/v1/rosters/:id/generate`| Trigger bulk generation. | `{ template_id, date_range, workers[] }` |
| POST | `/api/v1/rosters/:id/publish` | Transition to PUBLISHED. | |
| POST | `/api/v1/rosters/:id/lock` | Transition to LOCKED. | |
| GET | `/api/v1/rosters/my-schedule` | Worker's own schedule. | `?start=x&end=y` |
| GET | `/api/v1/rosters/team-schedule`| Supervisor's team schedule. | `?start=x&end=y` |
| GET | `/api/v1/rosters/summary` | Planned manpower aggregate. | `?site_id=x&date=y` |

## 14. Indexes

To support the heavy read-workload of attendance resolution and matrix views, the following indexes are mandatory on PostgreSQL:

- **Rosters Table:**
  - `idx_rosters_org_site_period` on `(organization_id, site_id, period_start, period_end)` — Optimize dashboard loading.
- **Roster Entries Table:**
  - `idx_roster_entries_worker_date` on `(organization_id, worker_id, date)` — **CRITICAL**: Used thousands of times daily during attendance check-in resolution.
  - `idx_roster_entries_roster_date` on `(roster_id, date)` — Optimize the matrix view rendering for site admins.
  - `idx_roster_entries_status` on `(status)` — Optimize leave update scans.

## 15. Error Codes

Consistent error codes ensure the frontend can render specific guidance to the user when roster operations fail.

- `ROSTER_NOT_FOUND`: The requested roster ID does not exist or belongs to another tenant.
- `ROSTER_ALREADY_PUBLISHED`: Attempted to modify metadata or structure that is frozen post-publication.
- `ROSTER_LOCKED`: Attempted to modify any aspect of a historically locked roster.
- `ROSTER_CONFLICT`: Pre-flight conflict detected (payload includes conflict array).
- `ROSTER_EMPTY`: Attempted to publish a roster with 0 entries.
- `ROSTER_WORKER_ON_LEAVE`: Attempted manual entry for a worker on approved leave.
- `ROSTER_WORKER_NO_ASSIGNMENT`: The specified worker lacks a valid assignment for the site/date.
- `ROSTER_DATE_OUT_OF_BOUNDS`: Attempted to add an entry for a date outside the roster's `period_start` / `period_end`.
- `ROSTER_TEMPLATE_NOT_FOUND`: Referenced template ID does not exist.
- `ROSTER_LOCK_PREMATURE`: Attempted to lock a roster before its period has started.
