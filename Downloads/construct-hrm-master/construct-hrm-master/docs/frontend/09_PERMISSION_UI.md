# 09. Permission UI Strategy
# Construction Workforce HRM

## 1. Principle
The backend API is the ultimate enforcer of security and data scopes (Multi-tenancy ADR-005, Role definitions ADR-002). The frontend's responsibility is to provide a clean UX by **hiding or disabling** elements the user cannot access.

## 2. Handling Roles and Modules
We use a centralized `usePermission` hook that checks the user's role against the module catalog requirements.

### 2.1 Hiding vs. Disabling
*   **Hide entire sections/pages:** If a user doesn't have read access to a module (e.g., Supervisor trying to see Payroll), the navigation link is completely hidden, and accessing the route directly redirects to a `403 Forbidden` standard page.
*   **Disable actions:** If a user has read access but not write access (e.g., HR viewing a locked Payroll run), the "Process Payroll" button is visible but **disabled**. A tooltip should explain *why* it is disabled (e.g., "You do not have permission to execute this action" or "Payroll run is locked").

## 3. Data Scoping UI (Row-Level Visibility)
Users only see data relevant to their scope.
*   **Project Manager:** Sees a dropdown of *their* assigned projects.
*   **Supervisor:** Sees a dropdown of *their* assigned sites.
*   **Implementation:** The API automatically scopes data based on the user's token. The UI does not need to pass `?supervisorId=123` to filter lists; calling `GET /projects` naturally returns the scoped list.

## 4. The `usePermission` Hook
```typescript
// src/lib/hooks/usePermission.ts
import { useAuthStore } from '../stores/useAuthStore';

type Action = 'create' | 'read' | 'update' | 'delete' | 'approve';
type Resource = 'employee' | 'attendance' | 'payroll' | 'project' /* ... */;

export const usePermission = (resource: Resource, action: Action) => {
  const user = useAuthStore(state => state.user);
  
  if (!user) return false;
  if (user.role === 'PLATFORM_SUPER_ADMIN' || user.role === 'ORG_OWNER') return true;

  // Check specific role matrices defined in 04_USER_ROLES.md
  const permissions = RolePermissionMatrix[user.role];
  return permissions[resource]?.includes(action) ?? false;
};
```

### Usage in Components
```tsx
import { usePermission } from '@/lib/hooks/usePermission';

export const EmployeeDetail = ({ employee }) => {
  const canEdit = usePermission('employee', 'update');

  return (
    <div>
      <h1>{employee.name}</h1>
      {/* Hide the button entirely if no permission */}
      {canEdit && <Button>Edit Profile</Button>}
    </div>
  );
}
```

## 5. Approvals and Workflows
Certain actions trigger workflows instead of immediate execution.
*   If a user lacks direct `update` permission but has `request` permission, the UI changes "Save" to "Submit for Approval".
*   This creates a `Permission` or `Exception` record on the backend, which routes to the approver's dashboard.
