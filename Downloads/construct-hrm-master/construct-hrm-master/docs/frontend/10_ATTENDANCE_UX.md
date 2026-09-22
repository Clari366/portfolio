# 10. Attendance UX Workflows
# Construction Workforce HRM

## 1. Core Philosophy
Attendance is the lifeblood of this application. It must be completely frictionless for the worker, verifiable for the supervisor, and audit-proof for HR. The frontend **never calculates hours**, it only collects secure events.

## 2. The Check-in Flow (Worker Mobile App)

This is the most critical UX path in the system.

### Step 1: Initialization & Location Verification
*   **UI State:** Large circular button pulsing "Checking Location...".
*   **Action:** App fetches GPS coordinates (`expo-location`).
*   **Validation:** App calculates distance to the assigned `Site` geofence.
*   **Failure UX:** If outside geofence, screen turns amber. Shows "You are X meters outside the site." User can retry, or "Check-in with Exception" (flags for supervisor approval).

### Step 2: Liveness & Face Capture
*   **UI State:** Camera view opens. A circular mask guides the user's face.
*   **Action:** User places face in the circle. 
*   **Validation:** Lightweight on-device check ensures a face is present and well-lit. 
*   **Capture:** Image is captured automatically when conditions are met, or via a large manual capture button.

### Step 3: Event Submission
*   **UI State:** "Securing Attendance..." loading spinner.
*   **Action:** GPS, Timestamp, and Face Image are compiled into an `AttendanceEvent` payload.
*   **Network Check:** 
    *   *Online:* Payload sent to `POST /attendance/check-in`. Success screen (Green Checkmark).
    *   *Offline:* Payload saved to SQLite. Success screen (Green Checkmark with "Saved Offline" badge).

## 3. Shift Management (Supervisor Mobile/Web)

### Bulk Check-in (Muster Roll)
Supervisors often check in gangs of workers who don't have smartphones.
*   **UX:** A vertically scrollable list of assigned workers. Each row has quick-tap buttons: [Present] [Absent] [Half-Day].
*   **Flow:** Supervisor taps "Present" for 15 workers. A sticky bottom bar appears: "Submit 15 Attendances". Supervisor taps submit, takes *one* group photo (optional based on site policy), and the batch is sent.

### Exception Handling
When workers check in outside the geofence, or facial recognition confidence is low (backend flags this), it generates an Exception.
*   **UX:** Supervisor sees a red badge on the "Approvals" tab.
*   **Detail View:** Shows a map with the site geofence and the pin where the worker checked in. Shows the reference face photo next to the check-in photo.
*   **Action:** Supervisor clicks "Approve" (validates attendance) or "Reject" (marks as absent).

## 4. Visualizing Attendance (HR Web App)

### The Attendance Timeline
For resolving disputes, HR needs a clear view of a worker's day.
*   **Component:** `AttendanceTimeline`
*   **UX:** A vertical or horizontal stepper showing exact times:
    *   08:02 AM - Check In (Location Verified)
    *   01:00 PM - Lunch Out
    *   01:45 PM - Lunch In
    *   06:15 PM - Check Out (Overtime Flagged)
*   **Click Action:** Clicking any node opens a popover with the raw GPS map pin and the face photo captured at that exact moment.
