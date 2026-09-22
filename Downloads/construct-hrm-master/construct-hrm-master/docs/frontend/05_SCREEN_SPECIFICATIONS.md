# 05. Web Screen Specifications
# Construction Workforce HRM

This document provides detailed layout and interaction specifications for the most complex web screens.

## 1. The Roster Grid (`/roster`)
This is the most interaction-heavy screen in the application. It allows Supervisors/PMs to assign workers to shifts across a timeline.

*   **Layout:** 
    *   Top Bar: Date Range Picker (Weekly/Monthly), Site Filter, Trade Filter.
    *   Left Column (Sticky): Worker Names and Trades.
    *   Main Grid: Columns representing days. Cells representing the assigned Shift.
*   **Interactions:**
    *   **Drag-to-fill:** Click a shift cell and drag across days to assign the same shift for the whole week.
    *   **Context Menu (Right-Click):** "Mark as Off", "Change Shift", "Swap Worker".
*   **Performance:** Must use virtualization (e.g., `@tanstack/react-virtual`) because a site might have 500 workers across 30 days (15,000 DOM nodes if rendered naively).

## 2. Employee 360 Profile (`/employees/[id]`)
A comprehensive view of a single worker.

*   **Layout:**
    *   **Header:** Worker Photo, Name, ID, Current Status (Active/Inactive), Current Site.
    *   **Tabs:**
        *   *Personal:* Demographics, Address, Emergency Contact.
        *   *Job Details:* Current Work Assignment, Supervisor, Trade, Base Wage.
        *   *Compliance:* PF Number, UAN, ESI Number, Bank Account Details.
        *   *Documents:* Grid of uploaded files (Aadhar, Medical Certificate).
        *   *Attendance History:* A mini-calendar highlighting present/absent days.
*   **Interactions:**
    *   "End Assignment" button (triggers a modal to offboard or transfer the worker).
    *   Inline editing for basic details (if permissions allow).

## 3. Payroll Run Review (`/payroll/runs/[id]`)
The finance/HR interface for reviewing calculated wages before locking them.

*   **Layout:**
    *   Top: Progress Stepper (Draft -> Calculated -> Reviewed -> Locked -> Paid).
    *   Summary Cards: Total Payout, Total PF Deduction, Total ESI Deduction, Total OT Hours.
    *   Data Table: One row per worker. 
        *   Columns: Name, Basic, DA, HRA, Gross, PF, ESI, PT, TDS, Net Payable.
*   **Interactions:**
    *   **Expandable Rows:** Clicking a row expands to show *how* the attendance translated to the final calculation (e.g., "24 days present + 12 hrs OT").
    *   **Manual Overrides:** Authorized users can click a cell to add a manual bonus or deduction.
    *   **Approve All:** Bulk action to move the run to the 'Locked' state.
