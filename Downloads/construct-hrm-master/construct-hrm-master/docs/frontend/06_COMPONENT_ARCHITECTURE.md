# 06. Component Architecture
# Construction Workforce HRM

## 1. Principles
The component architecture follows a modified Atomic Design pattern tailored for Next.js and React Native.
*   **DRY (Don't Repeat Yourself):** Highly reusable base components.
*   **Separation of Concerns:** UI components are "dumb" (accept props, emit events). Container components are "smart" (fetch data, manage state).
*   **Consistency:** All basic UI elements use the established Design System.

## 2. Component Hierarchy

### Level 1: UI Primitives (Atoms & Molecules)
Located in `components/ui/`. These are the unstyled components from `shadcn/ui` wrapped with Tailwind classes. They have zero business logic.
*   `Button`, `Input`, `Select`, `Badge`, `Card`, `Modal`, `Table`

### Level 2: Shared Domain Components
Located in `components/shared/`. These are reusable combinations of UI primitives that understand light domain context but don't fetch their own data.
*   `StatusBadge` (Maps `APPROVED`, `PENDING`, `REJECTED` to specific colors).
*   `UserAvatar` (Displays photo or initials).
*   `EmptyState` (Standardized empty illustration + text + action button).
*   `ConfirmationDialog` (Reusable wrapper for delete/approve actions).

### Level 3: Feature Components
Located in `components/[module]/`. These are complex, domain-specific components. They may fetch their own data via TanStack Query hooks.
*   `attendance/AttendanceTimeline`: Renders the Check-in → Lunch → Break sequence.
*   `roster/RosterGrid`: The complex drag-and-drop calendar matrix.
*   `permissions/ApprovalCard`: Displays an exception request with Approve/Reject buttons.
*   `projects/SiteMap`: Leaflet map showing site location and geofence radius.

### Level 4: Page / Screen Components
Located in `app/` (Web) or `screens/` (Mobile). These assemble the layout, handle route params, and orchestrate the feature components.

## 3. Core Component Specifications

### 3.1 Forms
All forms use a consistent wrapper pattern:
```tsx
<Form {...form}>
  <form onSubmit={form.handleSubmit(onSubmit)}>
    <FormField
      control={form.control}
      name="shiftId"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Shift</FormLabel>
          <FormControl>
            <Select {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  </form>
</Form>
```

### 3.2 Data Tables
All standard lists (Employees, Projects, Contractors) use a wrapper around TanStack Table:
*   **Features:** Server-side pagination, sorting, and row selection.
*   **Standard Layout:** Search bar on top left, Filters on top right, Table in center, Pagination controls on bottom.

### 3.3 The AttendanceCard (Mobile & Web)
A highly reusable component used heavily in the mobile app and supervisor dashboard.
*   **Inputs:** `AttendanceRecord` object.
*   **Outputs:** Displays current status (`WORKING`, `ON_LUNCH`, `ABSENT`), total hours, and provides contextual action buttons (e.g., if `WORKING`, show `Lunch` and `Check Out` buttons).

## 4. Mobile-Specific Component Rules
*   **Touch Targets:** All clickable elements (buttons, list items) must have a minimum height of `48px` to accommodate gloved or dirty hands on site.
*   **Text Contrast:** Use high contrast text colors by default, as the app will frequently be used outdoors in direct sunlight.
*   **Feedback:** All destructive or critical actions (Check-in, Check-out, Submit Leave) must provide immediate visual/haptic feedback and explicit success/error toasts.
