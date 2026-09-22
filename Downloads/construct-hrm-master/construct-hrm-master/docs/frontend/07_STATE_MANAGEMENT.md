# 07. State Management
# Construction Workforce HRM

## 1. Core Philosophy
We strictly separate **Server State** (data fetched from the API) from **Local UI State** (is a modal open, what is typed in a search box, selected sidebar tab). 

**Rule:** Do not place API responses into global state stores (like Redux or Zustand).

## 2. Server State: TanStack Query (React Query)
Used across both Web and Mobile apps for fetching, caching, synchronizing, and updating server state.

### Key Capabilities Used:
*   **Caching & Deduping:** Multiple components requesting the current user's profile or today's attendance will result in a single network request.
*   **Invalidation:** When a supervisor approves a leave request (`useApproveLeaveMutation`), the system automatically invalidates the `['leave-requests']` and `['leave-balances']` queries to refresh the UI immediately.
*   **Optimistic Updates:** For actions like "Checking In" on mobile or "Approving" an exception on the web, the UI will optimistically update to show success immediately, rolling back if the network request fails.

### Query Key Structure:
Standardized array-based keys for predictable invalidation.
```typescript
// Pattern: [domain, resource, filters/id]
['employees', 'list', { projectId: '123', status: 'ACTIVE' }]
['attendance', 'today', { siteId: '456' }]
['payroll', 'run', 'run-id-789']
```

## 3. Local UI State: Zustand
Zustand is used for global client-side state that doesn't belong in the URL and spans across widely separated components.

### Stores Created:
1.  **`useAuthStore`**: Stores the JWT token, user roles, and current `organizationId`.
2.  **`useUIStore`**: Manages global UI elements like the mobile sidebar state, global confirmation modals, and theme.
3.  **`useAttendanceActionStore`**: (Mobile) Holds temporary state during the multi-step check-in process (e.g., holding the GPS result while the user takes their face photo).

### Example Zustand Store:
```typescript
interface AuthState {
  token: string | null;
  user: UserProfile | null;
  organizationId: string | null;
  setAuth: (token: string, user: UserProfile) => void;
  logout: () => void;
}
```

## 4. URL State (Web)
For the Web App, the URL is the ultimate source of truth for view states.
*   **Pagination, Filtering, and Sorting:** Must be stored in URL search parameters (e.g., `?page=2&trade=Mason&sort=desc`).
*   **Why?** So HR and Project Managers can bookmark specific views, share links with each other (e.g., "Look at this muster roll"), and refresh the page without losing their context.
*   **Implementation:** Use Next.js `useRouter` and `useSearchParams`.

## 5. Form State: React Hook Form + Zod
Forms manage their own localized, uncontrolled state using React Hook Form.
*   Global state is never used for forms.
*   Zod schemas define the shape and validation rules, directly matching the backend DTOs.
