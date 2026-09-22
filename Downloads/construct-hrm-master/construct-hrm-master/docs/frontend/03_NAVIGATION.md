# 03. Navigation Architecture
# Construction Workforce HRM

## 1. Web Navigation Strategy (Next.js)

The web application uses a persistent left sidebar layout for primary navigation and a top bar for user profile, organization switching, and notifications. 

The sidebar is **Role-Aware**, meaning items are dynamically hidden based on the user's permissions.

### 1.1 Web Sidebar Structure
*   **Dashboard** (Home Icon) - Consolidates widgets based on role.
*   **Workforce** (Users Icon)
    *   Employees (Sub-menu)
    *   Contractors
    *   Work Assignments
*   **Projects & Sites** (Map Pin Icon)
    *   Projects List
    *   Sites & Zones
*   **Attendance & Time** (Clock Icon)
    *   Today's Muster
    *   Roster & Shifts
    *   Attendance History
    *   Leave Requests
*   **Payroll & Finance** (Dollar Sign Icon) *[Restricted]*
    *   Payroll Runs
    *   Salary Structures
    *   Labour Cost Reports
*   **Compliance & Docs** (Shield Icon) *[Restricted]*
    *   Company Documents
    *   Worker KYC/Compliance
*   **Settings** (Gear Icon) *[Super Admin / Owner Only]*
    *   Organization Profile
    *   Role Management
    *   Approval Workflows

### 1.2 Top Navigation Bar
*   **Organization Switcher:** Dropdown to switch between child companies (if multi-tenant owner).
*   **Global Search:** Quick jump to Employee, Project, or Site (Cmd+K / Ctrl+K).
*   **Notifications:** Bell icon with unread count for pending approvals.
*   **Profile Menu:** Edit profile, Logout.

## 2. Mobile Navigation Strategy (React Native)

Mobile navigation must be thumb-friendly and extremely simple. We use a **Bottom Tab Navigator** as the root, with nested **Stack Navigators**.

### 2.1 The "Worker" Tab Layout
*   **Home Tab:** Big Check-in Button, current shift status, recent sync status.
*   **History Tab:** Calendar view of past attendance (Present, Absent, Leave).
*   **Money Tab:** Recent payslips and advances.
*   **Profile Tab:** Basic details, uploaded documents, Settings (Logout).

### 2.2 The "Supervisor" Tab Layout
*   **Dashboard Tab:** Quick stats (Total workers expected vs arrived).
*   **Team Tab:** View assigned workers, bulk check-in (Muster Roll).
*   **Approvals Tab:** Pending exceptions (GPS out of bounds, Leave requests). Red badge indicator.
*   **Profile Tab:** Standard settings.
