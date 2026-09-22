# 17. Frontend Task Breakdown
# Construction Workforce HRM

This breakdown provides atomic, actionable tasks for frontend engineers, mapping directly to the backend domain phases.

## Phase 1: Web Foundation & Auth (Weeks 1-2)
*   [FE-CORE-001] Initialize Next.js App Router workspace, install Tailwind, shadcn/ui.
*   [FE-CORE-002] Setup Axios client, Interceptors, and TanStack Query Provider.
*   [FE-CORE-003] Implement base layout (Sidebar, Topbar) with responsive collapse.
*   [FE-AUTH-001] Build `/auth/login` page with Zod validation.
*   [FE-AUTH-002] Implement Zustand Auth Store and Token extraction logic.
*   [FE-AUTH-003] Build `/auth/forgot-password` flow.
*   [FE-ORG-001] Build Multi-tenant Onboarding Wizard (`/onboarding`).

## Phase 2: Core HR & Workforce (Weeks 3-4)
*   [FE-EMP-001] Build reusable Data Table component (TanStack Table).
*   [FE-EMP-002] Implement Employee List page (`/employees`).
*   [FE-EMP-003] Build Employee Onboarding multi-step form.
*   [FE-EMP-004] Implement Employee 360 Profile (Tabs, Data fetching).
*   [FE-PROJ-001] Build Projects & Sites listing.
*   [FE-PROJ-002] Implement Site Map component (Leaflet) for viewing geofences.

## Phase 3: Mobile Foundation & Attendance (Weeks 5-6)
*   [FE-MOB-001] Initialize Expo React Native app, NativeWind, React Navigation.
*   [FE-MOB-002] Build Mobile Auth & OTP flow.
*   [FE-MOB-003] Implement offline SQLite queue for attendance events.
*   [FE-ATT-001] Build Worker Home Screen (Check-in/out buttons).
*   [FE-ATT-002] Integrate `expo-location` and geofence validation math.
*   [FE-ATT-003] Integrate `expo-camera` for face capture mask UI.
*   [FE-ATT-004] Build background sync task for flushing SQLite queue.

## Phase 4: Web Operations & Rostering (Weeks 7-8)
*   [FE-ROS-001] Build Roster Grid UI (Dates x Workers matrix).
*   [FE-ROS-002] Implement drag-and-drop shift assignment logic.
*   [FE-ATT-005] Build Today's Attendance Dashboard (Web).
*   [FE-ATT-006] Build Attendance History timeline component.
*   [FE-EXC-001] Build Supervisor Exception Approval inbox.

## Phase 5: Finance & Compliance (Weeks 9-10)
*   [FE-PAY-001] Build Payroll Runs listing.
*   [FE-PAY-002] Build Payroll Calculation Review table with editable override cells.
*   [FE-PAY-003] Implement Payslip PDF generation/viewing.
*   [FE-REP-001] Build Compliance Reports download dashboard (PF, ESI).
