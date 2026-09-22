# 01. Web Architecture
# Construction Workforce HRM

## 1. Overview
The web application serves Owners, HR Managers, Project Managers, and Finance roles. It is an administrative and operational dashboard designed to handle large datasets (rosters, payroll, attendance histories) with high performance and complex data relationships.

## 2. Core Technology Stack
| Component | Choice | Rationale |
|-----------|--------|-----------|
| **Framework** | Vite + React | Fast HMR, lightweight SPA architecture. |
| **Language** | TypeScript (Strict) | Type safety across complex domain models (attendance, shifts, payroll). |
| **Routing** | React Router DOM | Standard client-side routing for the SPA. |
| **Styling** | Tailwind CSS | Utility-first, fast iteration, standard for modern React apps. |
| **UI Components** | shadcn/ui | Accessible, unstyled primitives customized to our specific design system. |
| **Data Fetching** | TanStack Query | Handles server state, caching, pagination, and invalidation beautifully. |
| **Forms** | React Hook Form + Zod | Performant form state management with strict schema validation. |
| **Tables** | TanStack Table | Headless UI for complex data grids (Muster, Roster, Payroll). |
| **Charts** | Recharts | Composable SVG charts for dashboard widgets. |
| **Maps** | react-leaflet | Open-source mapping for Geofence/Location definitions. |

## 3. Directory Structure
```text
apps/web/src/
├── app/                          # Next.js App Router
│   ├── (auth)/                   # Authentication flows (login, reset-password)
│   ├── (dashboard)/              # Main application shell
│   │   ├── dashboard/            # Role-specific overviews
│   │   ├── employees/            # Worker management
│   │   ├── projects/             # Projects, Sites, Locations, Zones
│   │   ├── attendance/           # Today's attendance, History, Detail
│   │   ├── roster/               # Shift assignment grid
│   │   ├── payroll/              # Salary, Payroll Runs, Payslips
│   │   └── ...                   # Other modules
│   ├── onboarding/               # Company/Wizard onboarding
│   └── layout.tsx                # Root layout & providers
├── components/
│   ├── ui/                       # Base shadcn/ui components
│   ├── layout/                   # Sidebar, Topbar, PageHeader
│   ├── shared/                   # Domain-agnostic reusable components
│   └── [module]/                 # Domain-specific components (e.g., attendance/AttendanceTimeline)
├── lib/
│   ├── api/                      # Axios client and API service wrappers
│   ├── hooks/                    # Custom React hooks (usePermission, useDataScope)
│   ├── stores/                   # Zustand local state stores
│   ├── utils/                    # Helper functions (cn, date formatting)
│   ├── validators/               # Zod schemas (shared with backend where possible)
│   └── types/                    # TypeScript interfaces
└── styles/
    └── globals.css               # Tailwind directives and CSS variables
```

## 4. Rendering Strategy (SSR vs CSR)
Given this is a B2B SaaS application behind a login wall, SEO is irrelevant. However, performance and perceived load times are critical.

*   **Server Components (SSR/RSC):** Used by default for layouts, page shells, data-fetching boundaries, and read-only views (e.g., viewing an employee profile or a read-only report).
*   **Client Components (CSR):** Explicitly marked with `"use client"` for interactive elements: data tables with sorting/filtering, forms, the interactive Roster grid, maps, and UI elements requiring hooks (modals, dropdowns).

## 5. Module Implementation Patterns
Each feature module (e.g., `attendance`) encapsulates its own components, hooks, and types where applicable, preventing the `components/` directory from becoming a dumping ground.

Example:
```text
src/components/attendance/
├── AttendanceCard.tsx
├── AttendanceTimeline.tsx
├── ExceptionBadge.tsx
└── hooks/
    └── useAttendanceFilters.ts
```

## 6. Authentication & Security
*   **NextAuth.js (Auth.js):** Handles session management via JWT.
*   **Middleware:** `src/middleware.ts` intercepts all requests to `/dashboard/*` to ensure valid sessions and handles redirection to `/auth/login` for unauthenticated users.
*   **RBAC UI:** UI elements are conditionally hidden based on permissions, though the backend remains the ultimate authority (see `09_PERMISSION_UI.md`).
