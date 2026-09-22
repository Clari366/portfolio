# 12. Mobile Screen Catalog
# Construction Workforce HRM

This document maps all screens in the React Native application.

## 1. Authentication (Stack)
*   `LoginScreen`: Input for Phone Number + OTP. Fallback to Email + Password.
*   `FaceEnrollmentScreen`: (First login only) Guides the user to take a baseline photo for future 1:1 facial recognition.

## 2. Worker Flow (Bottom Tabs)

### Home Tab
*   `WorkerDashboard`: 
    *   Large Contextual Button: "Check In", "Go to Lunch", "Check Out" depending on current state.
    *   Current Location indicator (Green text "At Site X" or Red text "Outside Geofence").
    *   Offline sync indicator.
*   `CameraModal`: Full-screen modal for capturing the face verification image during the check-in flow.

### History Tab
*   `AttendanceCalendar`: A standard calendar view. Dates are colored (Green = Present, Red = Absent, Yellow = Holiday). Clicking a date opens a bottom sheet with exact punch-in/out times.

### Money Tab
*   `PayslipList`: List of months.
*   `PayslipDetail`: PDF viewer or native rendering of the detailed wage slip (Earnings, Deductions, Net).

### Profile Tab
*   `WorkerProfile`: View basic details.
*   `LeaveRequestForm`: Simple form to request future time off (Start Date, End Date, Reason).

## 3. Supervisor Flow (Bottom Tabs)

### Dashboard Tab
*   `SupervisorDashboard`: High-level metrics. "145/150 Expected Workers On Site".

### Team Tab
*   `TeamList`: List of all assigned workers. Searchable.
*   `MusterRoll`: (Bulk Check-in) A fast checklist UI to mark workers present manually if they lack devices.
*   `WorkerDetail`: Supervisor's view of a worker (phone number to call them, current status).

### Approvals Tab
*   `ExceptionsList`: A unified inbox of things needing supervisor action (Out-of-bounds check-ins, Leave requests, Missed punches).
*   `ExceptionDetail`: Split screen. Top half shows a map with the check-in pin vs the site radius. Bottom half shows the worker's face photo. Buttons: [Approve] [Reject].

### Profile Tab
*   `SupervisorProfile`: Basic settings, logout.
