# 11. Attendance Engine Specification

## 1. Architecture Overview

The Attendance Engine is the core operational heartbeat of the Construction Workforce HRM. It is designed around an **event-based architecture**, departing from traditional simplistic two-timestamp (check-in/out) models. 

### 1.1 Event-Sourced Philosophy
The central aggregate root is the `AttendanceSession`. A session represents one logical work day for a specific worker (either an Employee or a Contractor Worker). Instead of mutating the session record directly when a worker performs an action, the system appends immutable `AttendanceEvent` records to the session.
- `CHECK_IN`
- `BREAK_START`
- `BREAK_END`
- `CHECK_OUT`

### 1.2 Server-Authoritative Calculations
All time-based computations (late minutes, early checkout minutes, break durations, working hours, and overtime) are completely **server-authoritative**. The client mobile app or kiosk merely submits raw events (timestamps, GPS coordinates, face verification payloads). The server calculates the derived metrics based on the exact configuration (shift rules, site policies, grace periods) effective at the time of the event.

### 1.3 Immutable History
If an attendance error occurs (e.g., a worker forgot to check out), the original session is preserved. A correction generates a new, approved `AttendanceSession` referencing the original (`correction_of_session_id`). Payroll and labour costing rely solely on the approved corrected session, preserving the unalterable audit trail of what actually happened on site.

---

## 2. Data Model

The data model is designed to support the event-sourced architecture and tenant isolation, with heavy denormalization to optimize high-frequency dashboard queries.

### 2.1 AttendanceSession

| Field | Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | PK | Unique identifier for the session. |
| `organization_id` | `UUID` | FK | Tenant isolation key. Mandatory on all queries. |
| `worker_type` | `ENUM` | | `EMPLOYEE` or `CONTRACTOR_WORKER`. |
| `worker_id` | `UUID` | FK | Polymorphic ID pointing to the respective worker table. |
| `work_assignment_id` | `UUID` | FK | The specific assignment context for this attendance. |
| `roster_id` | `UUID` | FK, Nullable | Points to the scheduled roster entry, if any. |
| `shift_id` | `UUID` | FK | Snapshot reference to the shift at check-in time. |
| `project_id` | `UUID` | FK | Denormalized for query performance. |
| `site_id` | `UUID` | FK | Denormalized for query performance. |
| `zone_id` | `UUID` | FK, Nullable | The specific zone where attendance was captured. |
| `supervisor_id` | `UUID` | FK | Denormalized reference to the worker's supervisor. |
| `date` | `DATE` | | The logical work day (handles cross-midnight shifts). |
| `status` | `ENUM` | | `OPEN`, `COMPLETED`, `AUTO_CLOSED`, `CORRECTED`, `CANCELLED`. |
| `shift_start_time` | `TIME` | Snapshot | Expected start time (e.g., 09:00). |
| `shift_end_time` | `TIME` | Snapshot | Expected end time (e.g., 18:00). |
| `grace_minutes` | `INT` | Snapshot | Allowed grace period before being marked late. |
| `late_threshold_minutes` | `INT` | Snapshot | Minutes after start time beyond which attendance is rejected. |
| `ot_threshold_minutes` | `INT` | Snapshot | Minimum extra minutes required to trigger overtime. |
| `site_location_policy_snapshot_id`| `UUID` | FK | Versioned policy snapshot (GPS, Face requirements) at check-in. |
| `actual_check_in` | `TIMESTAMPTZ`| | Denormalized from the first `CHECK_IN` event. |
| `actual_check_out` | `TIMESTAMPTZ`| | Denormalized from the last `CHECK_OUT` event. |
| `computed_late_minutes` | `INT` | | Server-calculated minutes late. |
| `computed_early_minutes`| `INT` | | Server-calculated minutes early on checkout. |
| `computed_break_minutes`| `INT` | | Server-calculated total break duration. |
| `computed_working_minutes`| `INT` | | Server-calculated net working time. |
| `computed_overtime_minutes`| `INT`| | Server-calculated overtime. |
| `correction_of_session_id`| `UUID` | FK, Nullable | If this session is a correction, points to the original. |
| `source` | `ENUM` | | `ONLINE_VERIFIED`, `OFFLINE_SYNCED`, `ADMIN_ENTRY`, `CORRECTION`. |
| `created_at` | `TIMESTAMPTZ`| | Creation timestamp. |
| `updated_at` | `TIMESTAMPTZ`| | Last update timestamp. |

### 2.2 AttendanceEvent

| Field | Type | Modifiers | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | PK | Unique identifier for the event. |
| `session_id` | `UUID` | FK | Points to the parent `AttendanceSession`. |
| `organization_id` | `UUID` | FK | Tenant isolation key. |
| `event_type` | `ENUM` | | `CHECK_IN`, `BREAK_START`, `BREAK_END`, `CHECK_OUT`. |
| `break_type` | `ENUM` | Nullable | `LUNCH`, `TEA`, `REST`, `PRAYER`, `PERSONAL`, `OTHER`. |
| `captured_at` | `TIMESTAMPTZ`| | The exact timestamp captured on the device. |
| `server_received_at`| `TIMESTAMPTZ`| | The timestamp the server processed the event. |
| `latitude` | `DECIMAL(10,8)`| | GPS latitude. |
| `longitude` | `DECIMAL(11,8)`| | GPS longitude. |
| `gps_accuracy_meters` | `DECIMAL` | | Device reported accuracy radius. |
| `computed_distance_meters`| `DECIMAL` | | Server-calculated Haversine distance from site center. |
| `geofence_result` | `ENUM` | | `INSIDE`, `OUTSIDE`, `UNKNOWN`. |
| `face_verification_result`| `ENUM` | | `VERIFIED`, `FAILED`, `NOT_REQUIRED`, `SKIPPED`. |
| `liveness_result` | `ENUM` | | `PASSED`, `FAILED`, `NOT_REQUIRED`, `SKIPPED`. |
| `face_confidence_score` | `DECIMAL` | Nullable | Vendor-provided confidence score (0.0 to 1.0). |
| `device_id` | `UUID` | FK | Device used for capture (links to `employee_devices`). |
| `device_trusted` | `BOOLEAN` | | Whether the device was pre-approved/trusted. |
| `event_source` | `ENUM` | | `ONLINE`, `OFFLINE_SYNCED`. |
| `offline_event_id`| `UUID` | Nullable | Client-generated ID used for deduplication during sync. |
| `is_immutable` | `BOOLEAN` | Default true| Marks the event as completely locked. |
| `created_at` | `TIMESTAMPTZ`| | Record creation time. |

---

## 3. Check-In Workflow

The Check-In process is the most critical pipeline in the system, combining context resolution, biometric validation, spatial validation, and policy evaluation.

### 3.1 14-Step Validation Pipeline

1. **Authenticate User:** Validate the JWT token and resolve the requesting User context.
2. **Resolve Worker Context:** Identify if the user maps to an `Employee` or `ContractorWorker`.
3. **Resolve Work Assignment:** Query active `work_assignments` for the worker valid for the current logical date.
4. **Resolve Project:** Traverse Assignment → Project.
5. **Resolve Site:** Traverse Assignment → Site.
6. **Resolve Roster (Optional):** Check if a specific roster entry overrides the default assignment shift today.
7. **Resolve Shift:** Load shift definition (times, grace period) from roster or assignment.
8. **Validate GPS Coordinates:** Ensure `lat` and `lng` are non-null and within valid geographical bounds (-90 to 90, -180 to 180).
9. **Validate Geofence:** Compute Haversine distance from provided coords to site center. Must be <= site `radius_m`.
10. **Validate GPS Accuracy:** Reject if `gps_accuracy_meters` exceeds the configured site threshold (e.g., > 50m).
11. **Validate Device:** Check `device_id` against `employee_devices`. Flag anomaly if a new, untrusted device is used.
12. **Validate Face Verification:** If `site_location_policy` requires face, invoke `FaceVerificationProvider.verify()`.
13. **Validate Liveness:** If required, invoke `FaceVerificationProvider.checkLiveness()`.
14. **Evaluate Attendance Policy:** Compare `captured_at` to `shift_start_time`. Check if it's too early, within grace, or outside the absolute threshold.
15. **Create Session & Event (Transaction):** Persist the `AttendanceSession` (OPEN) and the `CHECK_IN` `AttendanceEvent`.
16. **Calculate Late Minutes:** If `captured_at` > (`shift_start_time` + `grace_minutes`), calculate the exact delay.
17. **Generate Exception:** If late, create an `AttendanceException` (LATE).
18. **Auto-Approval Check:** Evaluate rules to auto-create an `AttendancePermission` if applicable.
19. **Return Result:** Return standard authoritative payload to client.

### 3.2 Mermaid Sequence Diagram

```mermaid
sequenceDiagram
    participant App as Mobile App
    participant API as Attendance API
    participant Context as Context Resolver
    participant Validator as Validation Engine
    participant Face as Face Provider
    participant DB as Database Transactions
    participant Exception as Exception Engine

    App->>API: POST /attendance/check-in { lat, lng, face_payload }
    API->>Context: Resolve Identity & Assignment
    Context-->>API: Worker, Project, Site, Shift
    
    API->>Validator: Validate Payload
    Validator->>Validator: Validate GPS Coords & Accuracy
    Validator->>Validator: Calculate Haversine Geofence
    
    opt If Face Required
        Validator->>Face: verify(worker_id, face_payload)
        Face-->>Validator: VERIFIED, score: 0.98
        Validator->>Face: checkLiveness(face_payload)
        Face-->>Validator: PASSED
    end
    
    Validator->>Validator: Evaluate Policy (Time vs Shift)
    Validator-->>API: Validation Passed
    
    API->>DB: BEGIN Transaction
    DB->>DB: Upsert AttendanceSession (status=OPEN)
    DB->>DB: Insert AttendanceEvent (CHECK_IN)
    
    opt If Check-in is Late
        API->>Validator: calculateLateMinutes()
        Validator-->>API: 15 minutes late
        API->>DB: Update Session (computed_late_minutes=15)
        API->>Exception: generateException(LATE, 15)
        Exception-->>DB: Insert AttendanceException
    end
    
    DB->>DB: COMMIT Transaction
    API-->>App: { session_id, status: OPEN, late_minutes: 15 }
```

---

## 4. Check-Out Workflow

The check-out pipeline complements the check-in process, focusing on closing the session and computing the final net working hours for the day.

1. **Resolve Open Session:** Look up the active `AttendanceSession` where `status = 'OPEN'` for the worker and logical date.
2. **Context & Spatial Validation:** Execute Steps 8-13 from the check-in pipeline (GPS, Geofence, Accuracy, Device, Face, Liveness) per checkout policies.
3. **Calculate Derived Values:**
    - **Total Break Minutes:** Sum of duration between all `BREAK_START` and `BREAK_END` event pairs.
    - **Working Minutes:** `(actual_checkout - actual_checkin) - total_break_minutes`.
    - **Early Checkout Minutes:** `max(0, shift_end_time - actual_checkout)`. Only applicable if departure is before the shift end and outside any allowed early departure threshold.
    - **Overtime Minutes:** `max(0, working_minutes - scheduled_shift_minutes + ot_threshold_adjustment)`.
4. **Create Event:** Persist the `CHECK_OUT` `AttendanceEvent`.
5. **Update Session:** Update the `AttendanceSession` record with the newly calculated `computed_*` fields.
6. **Generate Exceptions:**
    - `EARLY_CHECKOUT` if the worker left before the shift ended.
    - `OVERTIME` if `computed_overtime_minutes > 0` (requiring managerial approval to feed payroll).
7. **Complete Session:** Set `AttendanceSession.status = 'COMPLETED'`.

---

## 5. Break/Lunch Engine

Worker breaks occur within the bounds of a single `AttendanceSession`. Breaks can be paid or unpaid, configured via site or shift policies.

### 5.1 Endpoints
- `POST /attendance/sessions/:id/break-start { break_type: 'LUNCH' }`
- `POST /attendance/sessions/:id/break-end`

### 5.2 Flow
1. Receives `break-start` request. Validates that the session is `OPEN` and no other break is currently active.
2. Creates an `AttendanceEvent` of type `BREAK_START`.
3. Receives `break-end` request. Calculates the elapsed time.
4. Creates an `AttendanceEvent` of type `BREAK_END`.

### 5.3 Policy Controls (Evaluated Server-Side)
- **allowed_duration_minutes:** Maximum duration before a break is considered an overrun.
- **allowed_window:** The time band when the break is permitted (e.g., 12:30 to 14:00).
- **paid_or_unpaid:** Determines if the break duration is subtracted from gross working minutes to yield net working minutes.
- **max_count_per_day:** E.g., 1 Lunch, 2 Tea breaks.
- **gps_required / face_required:** Whether biometric and spatial checks are enforced for breaks (often disabled for breaks on closed sites to reduce friction).
- **overrun_threshold_minutes:** Tolerance before flagging an exception.

### 5.4 Exception Generation
If `(BREAK_END.captured_at - BREAK_START.captured_at)` > `allowed_duration_minutes`, the system automatically generates a `BREAK_OVERRUN` `AttendanceException`.

---

## 6. Exception Engine Integration

The Attendance Engine tightly couples with the Exception Engine to flag deviations from the expected schedule. Exceptions block the session from feeding a clean record to payroll until resolved.

### 6.1 AttendanceException Structure
| Field | Type | Description |
| :--- | :--- | :--- |
| `id` | `UUID` | PK. |
| `organization_id` | `UUID` | Tenant isolation key. |
| `session_id` | `UUID` | The problematic attendance session. |
| `event_id` | `UUID` | Nullable. The specific event causing the exception. |
| `type` | `ENUM` | `LATE`, `EARLY_CHECKOUT`, `MISSING_CHECKOUT`, `BREAK_OVERRUN`, `MISSED_BREAK`, `MISSED_LUNCH`, `ATTENDANCE_CORRECTION`, `OVERTIME`, `LOCATION_MISMATCH`, `FACE_FAILURE`, `GPS_LOW_ACCURACY`, `DEVICE_ANOMALY`. |
| `severity` | `ENUM` | `INFO`, `WARNING`, `ACTION_REQUIRED`, `CRITICAL`. |
| `computed_value` | `INT` | Quantitative measure (e.g., late by 12 mins). |
| `status` | `ENUM` | `OPEN`, `AUTO_RESOLVED`, `PENDING_APPROVAL`, `APPROVED`, `REJECTED`, `EXPIRED`. |
| `resolved_at` | `TIMESTAMPTZ`| When the exception was cleared. |
| `resolved_by` | `UUID` | Who cleared it (User ID). |
| `resolution_notes`| `TEXT` | Justification. |

### 6.2 Resolution Workflows
- **Manager Approval:** A supervisor approves a `LATE` exception, converting it to an `AttendancePermission`, which then normalizes the session for payroll.
- **Deduction:** The exception remains `REJECTED` or `EXPIRED`, and the payroll engine executes a deduction (Loss of Pay) based on compliance rules.

---

## 7. Night Shift / Cross-Midnight Handling

Handling shifts that span across midnight (e.g., 22:00 to 06:00) is notoriously difficult if relying on absolute dates. The engine handles this via **Logical Work Dates**.

### 7.1 Logical Date Assignment
- The `date` field on `AttendanceSession` represents the **logical date** of the shift, which is strictly the date of the scheduled shift start.
- If a shift is scheduled for 22:00 on October 1st, and the worker checks in at 21:50 on October 1st, the logical date is **October 1st**.
- If the worker checks in at 00:15 on October 2nd (late check-in for the same shift), the logical date is **still October 1st**.
- The `AttendanceEngine` determines the logical date by matching the `captured_at` time against the nearest valid `shift_start_time` within a defined scanning window (e.g., +/- 12 hours).

### 7.2 Absolute Timestamps
All internal duration calculations utilize `TIMESTAMPTZ` (UTC absolute timestamps). We never do date-relative math like "checkout time - checkin time" using just the clock strings.
`Working Time = (2026-10-02T06:05:00Z) - (2026-10-01T21:55:00Z)` perfectly yields the correct duration regardless of the midnight boundary.

---

## 8. Server-Side Calculations (The Formulas)

The core tenet (ADR-006): The client application **never** submits calculated totals. The server applies these exact formulas:

### 8.1 Late Minutes
```javascript
const grace_period_ms = session.grace_minutes * 60000;
const expected_start_ms = toTimestamp(session.date, session.shift_start_time).getTime();
const actual_in_ms = firstCheckInEvent.captured_at.getTime();

let late_minutes = 0;
if (actual_in_ms > (expected_start_ms + grace_period_ms)) {
    late_minutes = Math.floor((actual_in_ms - expected_start_ms) / 60000);
}
// Note: Late minutes are calculated from the *start time*, not the end of the grace period.
```

### 8.2 Early Checkout Minutes
```javascript
const expected_end_ms = toTimestamp(session.date, session.shift_end_time).getTime();
const actual_out_ms = lastCheckOutEvent.captured_at.getTime();
const early_threshold_ms = shift.early_threshold_minutes * 60000;

let early_minutes = 0;
if (actual_out_ms < (expected_end_ms - early_threshold_ms)) {
    early_minutes = Math.floor((expected_end_ms - actual_out_ms) / 60000);
}
```

### 8.3 Break Calculations
```javascript
let total_unpaid_break_minutes = 0;
let total_paid_break_minutes = 0;

for (const pair of breakEventPairs) {
    const duration = Math.floor((pair.end.captured_at - pair.start.captured_at) / 60000);
    if (policy.isPaidBreak(pair.break_type)) {
        total_paid_break_minutes += duration;
    } else {
        total_unpaid_break_minutes += duration;
    }
}
```

### 8.4 Net Working Minutes
```javascript
const gross_working_minutes = Math.floor((actual_out_ms - actual_in_ms) / 60000);
const net_working_minutes = gross_working_minutes - total_unpaid_break_minutes;
```

### 8.5 Overtime Minutes
```javascript
const scheduled_shift_minutes = getShiftDurationInMinutes(session.shift_start_time, session.shift_end_time);
const ot_threshold_minutes = session.ot_threshold_minutes;

let overtime_minutes = 0;
if (net_working_minutes > (scheduled_shift_minutes + ot_threshold_minutes)) {
    // OT is granted for the full amount beyond the scheduled time, provided the threshold is met
    overtime_minutes = net_working_minutes - scheduled_shift_minutes;
}
```

---

## 9. Missing Checkout Detection

A worker forgets to check out, or their phone battery dies. The session remains `OPEN`.

### 9.1 Background Job (BullMQ)
- **Schedule:** Runs every 15 minutes.
- **Target:** Queries all `attendance_sessions` where `status = 'OPEN'` and `organization_id` is active.
- **Logic:** 
  1. Calculate `max_expected_end_time = shift_end_time + configured_auto_close_minutes` (e.g., shift ends at 18:00, auto-close buffer is 4 hours = 22:00).
  2. If `current_time > max_expected_end_time`:
     - Update session `status = 'AUTO_CLOSED'`.
     - Update `updated_at = current_time`.
     - Insert `AttendanceException` of type `MISSING_CHECKOUT`.
  3. **Notification:** Trigger a push notification/SMS to the worker ("You missed checkout yesterday, please submit a correction") and the supervisor.

---

## 10. Attendance Correction Workflow

Mistakes happen (e.g., worker checked in at the wrong zone, or forgot to check out). Because history is immutable, we use a correction workflow.

1. **Request:** Worker or Admin sends a `POST /attendance/corrections` payload specifying the `session_id`, the corrected times, and a required `reason`.
2. **Approval Chain:** The request enters the generic `Approval Engine` (`39_WORKFLOW_ENGINE.md`). Status is `PENDING_APPROVAL`.
3. **Execution on Approval:**
   - The original `AttendanceSession` status changes from `AUTO_CLOSED` or `COMPLETED` to `CORRECTED`.
   - A **new** `AttendanceSession` is created.
   - `correction_of_session_id` points to the original session.
   - `source` is set to `CORRECTION`.
   - `status` is set to `COMPLETED`.
   - The new session contains the corrected denormalized values.
4. **Payroll:** The payroll engine always joins on `correction_of_session_id IS NULL OR status != 'CORRECTED'` to pick up only the final, valid session for a given date.

---

## 11. Offline Sync Contract

Construction sites frequently lack cellular coverage. The system must accept batched attendance events collected offline.

### 11.1 Client Payload
```json
{
  "offline_sync_batch": [
    {
      "offline_event_id": "a1b2c3d4...", // Client-generated UUID for idempotency
      "event_type": "CHECK_IN",
      "captured_at": "2026-10-01T08:55:00Z",
      "latitude": 28.535517,
      "longitude": 77.391029,
      "gps_accuracy_meters": 12.5,
      "device_id": "device-uuid-999"
    },
    // ... more events
  ]
}
```

### 11.2 Server Processing Rules
1. **Deduplication:** Check if `offline_event_id` exists in `attendance_events`. If yes, skip to prevent double counting.
2. **Time Window Validation:** Reject events where `captured_at` is in the future, or older than a configurable max-age (e.g., 7 days).
3. **Immutability:** The client cannot alter `captured_at` or GPS data once synced. The server treats the payload as a sealed truth block.
4. **Validation Pipeline:** The server runs the exact same geofence and policy checks as an online check-in.
5. **Tagging:** All inserted events receive `event_source = 'OFFLINE_SYNCED'`.

---

## 12. Concurrency Protection

Race conditions can lead to duplicate check-ins or corrupt session states.

1. **Database Constraints:** 
   - A partial unique index on `attendance_sessions` covering `(worker_id, date)` where `status != 'CANCELLED'`. This enforces one logical session per day.
2. **Idempotency Keys:** Mobile API calls must include an `X-Idempotency-Key` header. Redis caches the response for 24 hours. A retried network request returns the cached response instantly without hitting the DB.
3. **Advisory Locks:** For operations modifying an open session (e.g., `CHECK_OUT`), the NestJS service acquires a PostgreSQL advisory lock on the `worker_id` string hash. This ensures two concurrent `CHECK_OUT` requests process sequentially.
4. **Transactions:** All state mutations (Session updates + Event inserts + Exception creation) are wrapped in `BEGIN ... COMMIT` blocks via Prisma `$transaction`.

---

## 13. High-Frequency Indexes

To support rapid dashboard rendering and payroll extraction, specific B-Tree indexes are required.

- `idx_att_sess_org_worker_date`: `(organization_id, worker_id, date)` - Used for worker timeline views.
- `idx_att_sess_org_site_date`: `(organization_id, site_id, date)` - Used for Site Daily Muster rollups.
- `idx_att_sess_org_proj_date`: `(organization_id, project_id, date)` - Used for Project Headcount reporting.
- `idx_att_event_session_type`: `(session_id, event_type)` - Used to quickly calculate break durations.
- `idx_att_except_org_status_type`: `(organization_id, status, type)` - Used for the Supervisor Action Dashboard (showing pending exceptions).

---

## 14. API Endpoints

| Method | Path | Auth | Permission Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/attendance/check-in` | JWT | `attendance:write:self` | Submits a check-in event. Resolves context automatically. |
| `POST` | `/api/v1/attendance/check-out` | JWT | `attendance:write:self` | Submits a check-out event. Computes daily totals. |
| `POST` | `/api/v1/attendance/sessions/:id/break-start` | JWT | `attendance:write:self` | Initiates a break within an open session. |
| `POST` | `/api/v1/attendance/sessions/:id/break-end` | JWT | `attendance:write:self` | Terminates an active break. |
| `POST` | `/api/v1/attendance/sync/offline` | JWT | `attendance:write:self` | Submits a batch of client-queued offline events. |
| `POST` | `/api/v1/attendance/kiosk/event` | JWT (Kiosk) | `attendance:write:kiosk` | Endpoint for shared facial-recognition kiosks (processes multiple workers). |
| `GET`  | `/api/v1/attendance/sessions/today` | JWT | `attendance:read:self` | Returns the current user's active session and status. |
| `GET`  | `/api/v1/attendance/sites/:siteId/muster` | JWT | `attendance:read:site` | Returns the daily muster roll for a given site. |
| `POST` | `/api/v1/attendance/corrections` | JWT | `attendance:correct:self` | Submits a request to correct a past attendance session. |
| `GET`  | `/api/v1/attendance/exceptions/pending` | JWT | `attendance:approve:site` | Lists unresolved exceptions requiring supervisor approval. |
| `POST` | `/api/v1/attendance/exceptions/:id/resolve` | JWT | `attendance:approve:site` | Approves or rejects an exception, altering the session state. |

---

*This document serves as the implementation specification for the Backend API and Mobile App teams. Do not deviate from the server-authoritative and event-sourced constraints defined herein.*
