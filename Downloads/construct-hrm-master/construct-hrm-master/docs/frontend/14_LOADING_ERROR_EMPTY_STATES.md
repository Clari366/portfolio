# 14. Loading, Error, and Empty States
# Construction Workforce HRM

## 1. Principles
Every data-fetching component must handle three non-ideal states gracefully: Loading, Error, and Empty. The user must never be left staring at a blank white screen or a raw JSON error dump.

## 2. Loading States

### 2.1 Full Page Loads
*   **Mechanism:** Next.js `loading.tsx` file at the route level.
*   **UI:** A branded, full-page skeleton that mimics the layout of the destination page. For dashboards, show skeleton cards. For tables, show a skeleton table with 5 rows.

### 2.2 Component-Level Loads (TanStack Query)
*   **Mechanism:** Checking `isLoading` or `isFetching` from the `useQuery` hook.
*   **UI:** Use the `Skeleton` primitive from shadcn/ui.
```tsx
if (isLoading) {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-[250px]" />
      <Skeleton className="h-[200px] w-full" />
    </div>
  )
}
```

### 2.3 Mutation Loads (Button States)
*   When a user clicks "Save" or "Submit", the button must enter a disabled loading state to prevent double-submissions.
*   **UI:** Button text changes to "Saving..." and a small spinner icon replaces the leading icon.

## 3. Error States

### 3.1 Global Boundaries
*   **Mechanism:** Next.js `error.tsx` file.
*   **UI:** A generic "Something went wrong" page with a clear "Try Again" button and an internal reference code (correlation ID) to give to IT support.

### 3.2 Component-Level Errors
*   **Mechanism:** Checking `isError` and `error` from `useQuery`.
*   **UI:** An inline error banner (`Alert` component with `variant="destructive"`) explaining the issue.
*   **Standardized Mapping:** API errors (400, 403, 404, 500) must be mapped to human-readable text.
    *   `403` -> "You don't have permission to view this data."
    *   `404` -> "The requested record could not be found."
    *   `500` -> "The server encountered an error. Our team has been notified."

## 4. Empty States
Empty states are critical for onboarding and user guidance. An empty table is confusing; an empty state explains *why* it's empty and *what to do next*.

### 4.1 Standard Empty State Component
A reusable `<EmptyState />` component consisting of:
1.  **Illustration/Icon:** A subtle, monochromatic icon related to the context (e.g., a file folder for documents, a hard hat for employees).
2.  **Title:** Clear statement (e.g., "No Employees Found").
3.  **Description:** Helpful context (e.g., "Get started by adding your first employee or importing a CSV.").
4.  **Action Button (Optional):** Primary CTA (e.g., `+ Add Employee`).

### 4.2 Search/Filter Empty States
When a list is empty because of applied filters, the UI must distinguish this from a completely empty database.
*   **Title:** "No results match your filters."
*   **Action:** A "Clear Filters" button to easily reset the view.
