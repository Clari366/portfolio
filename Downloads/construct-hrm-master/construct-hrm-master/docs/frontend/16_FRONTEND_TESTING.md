# 16. Frontend Testing Strategy
# Construction Workforce HRM

## 1. Testing Pyramid

### 1.1 Unit Testing (Vitest + React Testing Library)
*   **Target:** Utility functions, hooks, and complex pure components.
*   **Coverage Goals:** 
    *   100% coverage on `utils/` (date manipulation, currency formatting, geofence math).
    *   100% coverage on Zod validation schemas.
    *   High coverage on custom hooks (e.g., `usePermission`).

### 1.2 Component Integration Testing (React Testing Library)
*   **Target:** Interactivity of molecules and organisms.
*   **Methodology:** Mock the API (using Mock Service Worker - MSW) and test user interactions.
*   **Example:** Test that clicking "Approve" on the `ExceptionCard` calls the mutation and optimistic UI updates correctly.

### 1.3 End-to-End Testing (Web)
*   **Tool:** Playwright.
*   **Target:** Critical user flows across the Next.js app.
*   **Key Flows to Cover:**
    *   Login -> Dashboard -> Logout.
    *   HR creating a new Employee.
    *   Supervisor assigning a Roster.
    *   Finance running Payroll and locking it.

### 1.4 End-to-End Testing (Mobile)
*   **Tool:** Detox (React Native) or Maestro.
*   **Target:** The core worker loop.
*   **Key Flows to Cover:**
    *   App startup -> Check Location -> Capture Face -> Sync.
    *   Offline mode: Disable network -> Check In -> Verify SQLite insertion -> Enable network -> Verify sync.

## 2. Visual Regression Testing
*   **Tool:** Storybook + Chromatic.
*   **Target:** All shared UI primitives (`components/ui`) and complex atoms.
*   **Goal:** Prevent CSS/Tailwind changes from accidentally breaking the design system across the app.

## 3. Test Data Management
*   **Mock Service Worker (MSW):** Used extensively during development and testing to simulate backend responses based on the OpenAPI specification, preventing the frontend from being blocked by backend development.
