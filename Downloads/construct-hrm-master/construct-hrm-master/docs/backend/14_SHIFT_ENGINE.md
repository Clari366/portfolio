# 14. Shift Engine Architecture

This document provides a comprehensive technical specification for the Shift Engine, a core sub-system of the Construction Workforce HRM platform. The Shift Engine is responsible for defining work schedule templates, enforcing timing rules, and calculating expected work hours, which in turn feed the Attendance Engine and Payroll calculations.

## 1. Architecture Overview

In the Construction Workforce HRM architecture, a fundamental distinction is drawn between **Shifts** and **Rosters**:

- **Shift (Template):** A definition of timing rules, grace periods, overtime thresholds, and break configurations. It represents a theoretical work period (e.g., "Morning Shift 09:00 - 18:00"). Shifts belong to an Organization and can be reused across multiple Projects, Sites, and Zones.
- **Roster (Instance):** The assignment of a specific Shift to a specific Worker (via `WorkAssignment`) on a specific calendar date. A Roster is the actionable schedule instance. It is the entity that says "Worker A is expected to work the Morning Shift on Sept 20th".

By separating the template (Shift) from the instance (Roster), the system allows for bulk scheduling, pattern-based auto-rostering, and centralized policy updates, while preserving the historical integrity of attendance records.

### Core Architectural Principles

1. **Server-Authoritative Calculations:** All determinations of lateness, early checkout, overtime (OT), and total worked minutes are calculated server-side based on the raw attendance events and the applied Shift Rule. The client never submits derived values.
2. **Effective-Dated Records:** Shift Rules (`ShiftRule`) are effective-dated. When a policy changes (e.g., grace period increases from 15 to 30 minutes), a new rule record is created rather than overwriting the old one. Historical attendance recalculations will always use the rule active on the specific date.
3. **Multi-Tenant Scoping:** Every shift and rule must be scoped to an `organization_id`. Tenant context is securely injected from the authenticated session.
4. **Timezone Awareness:** Construction sites may span multiple timezones. Every shift explicitly declares its timezone, ensuring that local time calculations for night shifts and daylight saving boundaries are accurate.

---

## 2. Data Model

The Shift Engine relies on several closely related tables. All tables are strictly isolated by `organization_id`.

### 2.1 Shift Table

The `shifts` table defines the core identity and type of the schedule template.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | Primary Key | Unique identifier for the shift template. |
| `organization_id` | `UUID` | Not Null, FK | Tenant identifier (from `organizations`). |
| `name` | `VARCHAR(100)` | Not Null | Human-readable name (e.g., "Morning Shift"). |
| `code` | `VARCHAR(50)` | Not Null, Unique(org) | System-friendly code (e.g., "MORN-01"). |
| `shift_type` | `VARCHAR(20)` | Not Null | Enum: `FIXED`, `FLEXIBLE`, `OVERNIGHT`, `ROTATING`, `SPLIT`, `PROJECT`, `ON_CALL`, `OPEN`. |
| `start_time` | `TIME` | Nullable | Expected start time (null for FLEXIBLE/OPEN). |
| `end_time` | `TIME` | Nullable | Expected end time (null for FLEXIBLE/OPEN). |
| `timezone` | `VARCHAR(50)` | Not Null | IANA Timezone (e.g., 'Asia/Kolkata', 'UTC'). |
| `is_cross_midnight`| `BOOLEAN` | Computed, Not Null| True if `end_time` < `start_time`. |
| `min_hours` | `DECIMAL(5,2)` | Nullable | Minimum expected hours (for FLEXIBLE shifts). |
| `max_hours` | `DECIMAL(5,2)` | Nullable | Maximum allowed regular hours. |
| `color_code` | `VARCHAR(7)` | Nullable | Hex code for UI roster rendering (e.g., '#FF5733'). |
| `is_active` | `BOOLEAN` | Default `true` | Soft delete/deactivation flag. |
| `created_at` | `TIMESTAMP` | Not Null | Auto-set on creation. |
| `updated_at` | `TIMESTAMP` | Not Null | Auto-updated on modification. |

### 2.2 ShiftRule Table

The `shift_rules` table contains the versioned policy and compliance settings for a shift.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | Primary Key | Unique identifier for the rule version. |
| `shift_id` | `UUID` | Not Null, FK | Link to the parent `shifts` record. |
| `organization_id` | `UUID` | Not Null, FK | Tenant identifier (security redundancy). |
| `grace_minutes` | `INT` | Default 15 | Minutes after `start_time` before marking LATE. |
| `late_threshold_minutes`| `INT` | Default 0 | Additional threshold before generating an Exception. |
| `early_checkout_threshold_minutes`| `INT` | Default 15 | Minutes before `end_time` to flag as EARLY. |
| `ot_threshold_minutes`| `INT` | Default 30 | Minutes after `end_time` before OT starts accruing. |
| `min_ot_minutes` | `INT` | Default 30 | Minimum required OT to record any overtime. |
| `max_ot_minutes_daily`| `INT` | Nullable | Maximum recognizable OT per day. |
| `max_ot_minutes_weekly`| `INT` | Nullable | Maximum recognizable OT per week. |
| `rounding_rule` | `VARCHAR(30)` | Not Null | Enum: `NONE`, `ROUND_UP_15`, `ROUND_DOWN_15`, `ROUND_NEAREST_15`, `ROUND_UP_30`, `ROUND_DOWN_30`. |
| `working_days` | `INT[]` | Not Null | ISO Day numbers [1,2,3,4,5,6] (1=Mon, 7=Sun). |
| `weekly_off_days` | `INT[]` | Not Null | ISO Day numbers [7]. |
| `half_day_start` | `TIME` | Nullable | Threshold time for half-day logic. |
| `half_day_end` | `TIME` | Nullable | Threshold time for half-day logic. |
| `break_auto_deduct` | `BOOLEAN` | Default `false`| Deduct break time even if worker didn't log it. |
| `break_auto_deduct_minutes`| `INT` | Nullable | Amount to deduct if `break_auto_deduct` is true. |
| `allow_early_checkin_minutes`| `INT` | Default 60 | How early a worker can check in before `start_time`. |
| `cross_midnight_date_attribution`| `VARCHAR(20)`| Default `CHECKIN_DATE`| Defines which date the session belongs to: `CHECKIN_DATE` or `CHECKOUT_DATE`. |
| `effective_from` | `DATE` | Not Null | Inclusive start date for this rule version. |
| `effective_to` | `DATE` | Nullable | Exclusive end date. Null means "current". |
| `created_at` | `TIMESTAMP` | Not Null | |
| `updated_at` | `TIMESTAMP` | Not Null | |

### 2.3 Split Shift Support (ShiftPeriods)

For SPLIT shifts, a single shift template defines multiple expected periods in a single day.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | Primary Key | |
| `shift_id` | `UUID` | Not Null, FK | Parent shift. |
| `period_number` | `INT` | Not Null | Sequence (e.g., 1, 2). |
| `start_time` | `TIME` | Not Null | Expected start for this block. |
| `end_time` | `TIME` | Not Null | Expected end for this block. |

### 2.4 Rotating Shift Support

For ROTATING patterns, these tables define the sequence and duration of the templates.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | Primary Key | `shift_rotation_patterns.id` |
| `organization_id` | `UUID` | Not Null, FK | Tenant identifier. |
| `pattern_name` | `VARCHAR(100)` | Not Null | e.g., "Weekly Forward Rotation". |

| Column | Type | Constraints | Description (shift_rotation_entries) |
|---|---|---|---|
| `id` | `UUID` | Primary Key | |
| `pattern_id` | `UUID` | Not Null, FK | Link to parent pattern. |
| `sequence_number`| `INT` | Not Null | The order in the pattern (1, 2, 3). |
| `shift_id` | `UUID` | Not Null, FK | The shift template to apply. |
| `duration_days` | `INT` | Not Null | How many days this shift is applied before rotating. |

---

## 3. Shift Types and Behaviors

The system supports a variety of shift configurations commonly found in construction and continuous manufacturing:

1. **FIXED:** 
   - *Description:* A standard shift with strict start and end times (e.g., 09:00 to 18:00).
   - *Behavior:* Check-ins before `start_time - allow_early_checkin_minutes` are blocked or flagged. Check-ins after `start_time + grace_minutes` generate a Late Exception. Overtime is strictly calculated against `end_time`.

2. **FLEXIBLE:** 
   - *Description:* Workers must complete a `min_hours` quota within a window, but start/end times are unconstrained.
   - *Behavior:* Start/End times are null. Overtime only accrues after `max_hours` has been exceeded. Late/Early exceptions are usually disabled unless a core-hours rule is injected.

3. **OVERNIGHT:** 
   - *Description:* Crosses the midnight boundary (e.g., 22:00 to 06:00).
   - *Behavior:* Automatically sets `is_cross_midnight = true`. Requires specific `cross_midnight_date_attribution` logic to determine if the 8-hour work session belongs to the calendar day the shift started on, or the day it ended on.

4. **ROTATING:** 
   - *Description:* A placeholder shift definition that dynamically resolves to different actual shifts (Morning -> Evening -> Night) based on the `ShiftRotationPattern`.
   - *Behavior:* Roster generation engines read the assignment's start date and map it against the rotation sequence to assign the concrete underlying FIXED or OVERNIGHT shift.

5. **SPLIT:** 
   - *Description:* Two disjoint work periods in a single day (e.g., 06:00-10:00 and 14:00-18:00). Common in site security and catering.
   - *Behavior:* Generates two sets of Attendance Expectations. The worker must check-in and check-out twice. The time between 10:00 and 14:00 is unpaid and is *not* tracked as a Break event. Total worked hours = (Period 1 duration) + (Period 2 duration).

6. **PROJECT:** 
   - *Description:* A dynamic shift tied strictly to site operational hours, which may vary by phase (e.g., Excavation phase vs. Fit-out phase).
   - *Behavior:* Inherits base parameters but allows Site Managers to override start/end times on a week-by-week basis without creating entirely new global templates.

7. **ON_CALL:** 
   - *Description:* Standby time.
   - *Behavior:* Does not generate late exceptions. Total time tracked is heavily scrutinized by Permissions and separate Payroll rules.

8. **OPEN:** 
   - *Description:* Unstructured work. Used for ad-hoc contractors.
   - *Behavior:* No fixed times. Simply records a running total of hours from check-in to check-out.

---

## 4. Cross-Midnight Handling

Handling overnight shifts is notoriously complex. The Shift Engine uses absolute timestamps for all internal calculations, mapping them back to a logical "Attendance Date" based on the `cross_midnight_date_attribution` setting.

### Mermaid Diagram: Cross-Midnight Timeline

```mermaid
sequenceDiagram
    participant Worker
    participant Terminal as Device/Kiosk
    participant Engine as Attendance/Shift Engine
    
    Worker->>Terminal: Check-in (Sept 20, 21:50)
    Terminal->>Engine: Event(CHECK_IN, 21:50:00)
    
    Note over Engine: Shift bounds: Sept 20 22:00 to Sept 21 06:00<br/>Attribution: CHECKIN_DATE
    
    Engine->>Engine: Resolve session date = Sept 20
    Engine->>Engine: Compare actual(21:50) vs expected(22:00)<br/>Result: On Time
    
    Worker->>Terminal: Check-out (Sept 21, 06:15)
    Terminal->>Engine: Event(CHECK_OUT, 06:15:00)
    
    Engine->>Engine: Link checkout to Sept 20 session
    Engine->>Engine: Calculate overtime threshold: 06:00 + 30m (OT threshold)
    Engine->>Engine: Checkout is 06:15 -> No OT accrued yet (under min_ot_minutes)
```

### Logical Flow
1. A check-in event arrives at 21:50 on Sept 20.
2. The Roster indicates the worker is assigned a 22:00 - 06:00 shift.
3. Because `cross_midnight_date_attribution` is `CHECKIN_DATE`, the Engine locks this entire continuous session to the **Sept 20** timesheet.
4. If a check-out occurs at 06:15 on Sept 21, the Engine knows to look up the open session from Sept 20, rather than assuming it's a very early morning check-out for a Sept 21 shift.
5. All grace period and OT calculations convert `TIME` strings into full ISO8601 Timestamps using the logical date + timezone before performing mathematical diffs.

---

## 5. Split Shift Handling

For SPLIT shifts, the system relies on the `shift_periods` table. 

**Example Configuration:**
- Period 1: 06:00 to 10:00
- Period 2: 14:00 to 18:00

**Attendance Expectations:**
When the Roster engine processes a split shift for a given date, it creates an `AttendanceSession` containing two distinct `AttendanceExpectation` blocks. 

**Calculation Business Rules:**
- The worker must provide a pair of `CHECK_IN` and `CHECK_OUT` events for *each* period.
- If the worker checks out at 10:00 and checks back in at 14:00, the 4-hour gap is *ignored* by the calculation engine (it is not a break, and it is not paid time).
- Late calculations run twice (once at 06:00, once at 14:00).
- Early calculations run twice (once at 10:00, once at 18:00).
- Overtime is calculated only at the end of the final period (after 18:00).

---

## 6. Rotating Shift Pattern Handling

Roster automation requires defining recurring patterns.

**Example: Weekly Rotation (3-Shift continuous operation)**
- `ShiftRotationPattern`: "Weekly 3-Shift"
- `Entries`:
  1. Sequence 1: Shift "Morning" (06:00-14:00), Duration: 7 days
  2. Sequence 2: Shift "Evening" (14:00-22:00), Duration: 7 days
  3. Sequence 3: Shift "Night" (22:00-06:00), Duration: 7 days

When a `WorkAssignment` applies this rotation starting on Monday, Jan 1:
- The Roster Generator loops from the assignment start date.
- Days 1-7 (Jan 1-7) get Morning.
- Days 8-14 (Jan 8-14) get Evening.
- Days 15-21 (Jan 15-21) get Night.
- Day 22 loops back to Morning.

The generation stops either at the `WorkAssignment.end_date` or at the system's look-ahead boundary (typically 30-90 days, generated asynchronously via BullMQ).

---

## 7. Shift Calculation Rules

The Shift Engine provides pure functions (or database views) to derive standard time metrics. All time calculations operate on UTC timestamps under the hood, formatted to the local site timezone for logical comparison.

### 7.1 Lateness Calculation
```javascript
let late_minutes = 0;
const raw_late = differenceInMinutes(actual_checkin, expected_start);

if (raw_late > shift_rule.grace_minutes) {
    if (raw_late >= shift_rule.late_threshold_minutes) {
        late_minutes = raw_late; // Entire period is considered late, not just (raw - grace)
    }
}
```
*Note: If `late_threshold_minutes` is defined, it acts as a secondary buffer before generating an `Exception` workflow.*

### 7.2 Early Checkout Calculation
```javascript
let early_minutes = 0;
const raw_early = differenceInMinutes(expected_end, actual_checkout);

if (raw_early > shift_rule.early_checkout_threshold_minutes) {
    early_minutes = raw_early;
}
```

### 7.3 Scheduled Hours Calculation
```javascript
let scheduled_minutes = 0;
if (is_cross_midnight) {
    // Add 24 hours to end time for calculation
    scheduled_minutes = differenceInMinutes(addDays(expected_end, 1), expected_start);
} else {
    scheduled_minutes = differenceInMinutes(expected_end, expected_start);
}
```

### 7.4 Overtime Calculation
Overtime is only generated if the worker checks out well past the end of the shift AND actually worked more than the expected schedule (to prevent rewarding late check-ins with overtime).

```javascript
let overtime_minutes = 0;
const time_past_end = differenceInMinutes(actual_checkout, expected_end);

if (time_past_end >= shift_rule.ot_threshold_minutes) {
    if (total_worked_minutes > scheduled_minutes) {
        overtime_minutes = total_worked_minutes - scheduled_minutes;
        
        // Enforce minimum threshold
        if (overtime_minutes < shift_rule.min_ot_minutes) {
            overtime_minutes = 0;
        }
        
        // Enforce daily cap
        if (shift_rule.max_ot_minutes_daily && overtime_minutes > shift_rule.max_ot_minutes_daily) {
            overtime_minutes = shift_rule.max_ot_minutes_daily;
        }
    }
}
```

### 7.5 Rounding Rules
After raw calculations, rounding rules are applied.
- `ROUND_NEAREST_15`: 12 mins -> 15 mins; 7 mins -> 0 mins.
- `ROUND_DOWN_30`: 28 mins -> 0 mins; 35 mins -> 30 mins. (Common in strict manufacturing compliance).

---

## 8. Working Days and Weekly Off

Every Shift Rule defines an array of `working_days` and `weekly_off_days` (using ISO 1-7).
- **Working Days:** Roster expectations are generated. If a worker fails to show, a `MISSING_CHECKOUT` or Absent status is flagged.
- **Weekly Off Days:** Roster expectations are NOT generated. If a worker *does* show up and checks in on a weekly off day, the engine flags the entire session as `Exception: WORK_ON_WEEKLY_OFF`, which typically routes to 1.5x or 2.0x overtime permission workflows.

**Holiday Overrides:**
The Leave/Holiday Engine can override the Shift Engine. If a date is declared a Site Holiday, the Roster generation will mark the day as a Holiday instead of a standard working day, neutralizing absent exceptions.

---

## 9. API Endpoints

The following REST API endpoints are exposed by the Shift Engine (all scoped to tenant).

### 9.1 Shift CRUD
- **`GET /api/v1/shifts`**
  - Query Params: `is_active`, `type`, `limit`, `offset`
  - Returns paginated list of shifts.
- **`POST /api/v1/shifts`**
  - Payload: Shift template details.
  - Returns: Created `id`.
- **`GET /api/v1/shifts/:id`**
  - Returns: Full shift template, including the currently active rule.
- **`PUT /api/v1/shifts/:id`**
  - Updates mutable template fields (name, color, type).
- **`DELETE /api/v1/shifts/:id`**
  - Soft deletes. Fails if `SHIFT_IN_USE`.

### 9.2 Shift Rules Management
- **`GET /api/v1/shifts/:id/rules`**
  - Returns timeline of all historical and current rules.
- **`POST /api/v1/shifts/:id/rules`**
  - Payload: Complete rule object + `effective_from`.
  - Behavior: Closes the `effective_to` of the previous rule and inserts a new version.

### 9.3 Metadata / Enums
- **`GET /api/v1/shifts/types`**
  - Returns active system enumerations (FIXED, FLEXIBLE, etc.).

---

## 10. Error Codes

| Error Code | HTTP Status | Description |
|---|---|---|
| `SHIFT_NOT_FOUND` | 404 | Shift UUID does not exist or belongs to another org. |
| `SHIFT_INVALID_TIMES` | 400 | Start/End time logic is broken (e.g., end < start but cross_midnight is manually forced false). |
| `SHIFT_OVERLAP` | 400 | A worker is assigned two rosters that conflict in physical time. |
| `SHIFT_IN_USE` | 409 | Attempted to hard-delete a shift linked to WorkAssignments. |
| `SHIFT_RULE_INVALID` | 400 | Validation failure (e.g., min_ot > max_ot, overlapping working/off days). |
| `SHIFT_ROTATION_BROKEN`| 400 | Pattern defines a shift ID that is inactive or deleted. |

---

## 11. Effective Dating for Shift Rules

A cornerstone of the architecture (Domain Model §6.2) is the historical immutability of policy snapshots. 

When generating payroll for August in mid-September, the calculations MUST use the Shift Rules as they existed in August.

**How it works:**
1. A Shift Rule is created effective `2026-01-01`. (Rule A: Grace = 15m)
2. On `2026-08-15`, HR decides to tighten policy. They submit a change to make Grace = 10m.
3. The API does **not** `UPDATE` Rule A.
4. Instead, it sets `Rule A.effective_to = 2026-08-14`.
5. It `INSERTS` Rule B with `effective_from = 2026-08-15` and `effective_to = NULL`.

When the Attendance Engine processes an event from `2026-08-10`, it joins `shift_rules` where `2026-08-10 BETWEEN effective_from AND COALESCE(effective_to, '9999-12-31')`, ensuring Rule A is applied.

---

## 12. Indexes

To support high-performance rostering and attendance calculation, the following database indexes MUST be implemented via Prisma migrations:

- `idx_shifts_org_active`: `CREATE INDEX ON shifts (organization_id, is_active);`
- `idx_shifts_org_type`: `CREATE INDEX ON shifts (organization_id, shift_type);`
- `idx_shifts_code_org`: `CREATE UNIQUE INDEX ON shifts (code, organization_id);`
- `idx_shift_rules_dates`: `CREATE INDEX ON shift_rules (shift_id, effective_from, effective_to);`
- `idx_shift_periods_shift`: `CREATE INDEX ON shift_periods (shift_id, period_number);`
- `idx_rosters_date_worker`: `CREATE INDEX ON rosters (organization_id, date, worker_ref);`

These indexes ensure that bulk overnight roster generation and real-time biometric check-in matching queries execute in sub-millisecond ranges.

---

## 13. Integration with Attendance & Workflow

- **Event Sourcing (Attendance):** The Shift Engine does not store check-ins. It is queried by the Attendance Engine to validate the `expected` bounds against the `actual` events.
- **Exceptions:** If the Shift Engine calculation flags `late_minutes > 0`, it emits a signal to the Exception Engine.
- **Workflow:** The Exception Engine then queries the Workflow Engine to see if the LATE exception auto-approves, auto-rejects, or requires Supervisor review. 

This strict separation of concerns prevents the Shift Engine from becoming bloated with organizational approval hierarchies.
