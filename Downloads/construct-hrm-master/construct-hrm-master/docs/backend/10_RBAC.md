# 10. Role-Based Access Control (RBAC)

This document details the Role-Based Access Control (RBAC) architecture for the Construction Workforce HRM SaaS platform. It expands upon the core principles established in `04_USER_ROLES.md`, the relationships defined in `06_DOMAIN_MODEL.md`, and the strict tenant isolation rules mandated by `ADR-005`.

---

## 1. RBAC Architecture

The authorization model is built on four distinct concepts that work together to secure the platform. They must never be conflated:

1. **Role**: A named collection of permissions (e.g., `HR_ADMIN`, `SUPERVISOR`). Roles are modular and composable. Users do not inherently *have* a role; they are assigned roles in the context of an Organization.
2. **Permission**: A granular action string representing a specific capability within a domain (e.g., `attendance.read`, `employee.create`). Permissions control *if* an action can be performed.
3. **Data Scope**: Limits *what data* a permission applies to. A user might have `attendance.read`, but the scope determines if they see all attendance records (Organization Scope) or only their team's records (Team Scope).
4. **Approval Authority**: A separate workflow concept layered on top of data visibility. It dictates who can *approve* a transition (e.g., a leave request or overtime exception). Being able to *read* an exception does not automatically grant the authority to *approve* it; authority is dynamically resolved based on reporting lines (Work Assignments).

This separation ensures that the system can handle complex, real-world construction hierarchies where a Site Manager can view data for a whole site (Scope), but can only approve exceptions for workers directly reporting to them (Authority).

---

## 2. Role Definitions

The system supports 14 default roles as defined in `04_USER_ROLES.md`. Roles are tenant-scoped (except `SUPER_ADMIN`).

### 2.1 SUPER_ADMIN
- **Description**: Platform-level operator managing tenants, billing, and system health.
- **Default Permissions**: All platform-level permissions; tenant-level permissions are accessible only via audited impersonation (break-glass).
- **Data Scope**: Cross-tenant (audited).
- **Approval Authority**: None within tenant business workflows.
- **Use Case**: Used purely by the SaaS provider's internal team to provision or support tenants.

### 2.2 OWNER
- **Description**: Ultimate authority over the organization's configuration and data.
- **Default Permissions**: All organization-level permissions, including full read/write across all modules.
- **Data Scope**: ORGANIZATION (Entire organization).
- **Approval Authority**: Final authority on all escalation chains.
- **Use Case**: The primary account holder or CEO who oversees operations and can step in to resolve highest-level escalations.

### 2.3 HR_ADMIN
- **Description**: Master of HR policies, onboarding, employee data, and compliance.
- **Default Permissions**: `employee.*`, `leave.manage_policies`, `document.*`, `onboarding.*`, `organization.read`, `compliance.manage_rules`.
- **Data Scope**: ORGANIZATION (People data).
- **Approval Authority**: Second-level leave approvals, onboarding sign-off, document verification.
- **Use Case**: Chief HR Officer or senior HR staff responsible for defining rules, not just processing daily tasks.

### 2.4 HR_MANAGER
- **Description**: Operational HR execution under the HR Admin's policy.
- **Default Permissions**: `employee.read`, `employee.update`, `document.read`, `document.verify`, `leave.read`, `leave.approve`.
- **Data Scope**: ORGANIZATION or DEPARTMENT (Configurable).
- **Approval Authority**: First-level leave/permission approval (where configured).
- **Use Case**: Daily processing of documents, handling routine employee queries, managing basic onboarding checklists.

### 2.5 PAYROLL_ADMIN
- **Description**: Manages salary structures, payroll execution, and statutory compliance.
- **Default Permissions**: `payroll.*`, `salary.*`, `employee.read`, `attendance.read`, `leave.read`.
- **Data Scope**: ORGANIZATION (Compensation data).
- **Approval Authority**: Payroll approval and lock.
- **Use Case**: The payroll specialist ensuring accurate calculations, handling tax deductions, locking payroll cycles.

### 2.6 FINANCE
- **Description**: Oversight of payroll cost, project labour cost, and budget tracking.
- **Default Permissions**: `labour_cost.*`, `payroll.read`, `report.view_financial`.
- **Data Scope**: ORGANIZATION (Cost and read-only payroll data).
- **Approval Authority**: Generally none; may be added to payroll approval chains.
- **Use Case**: Financial controller who needs to see labour cost impact on project budgets without needing to edit HR records.

### 2.7 PROJECT_MANAGER
- **Description**: Operational owner of specific projects, managing workforce planning and budgets.
- **Default Permissions**: `project.*`, `site.*`, `assignment.*`, `labour_cost.read`, `muster.read`.
- **Data Scope**: PROJECT (Only projects they are assigned to).
- **Approval Authority**: Overtime and manpower-related approvals within their projects.
- **Use Case**: Responsible for the delivery of an entire construction project across multiple sites.

### 2.8 SITE_MANAGER
- **Description**: Day-to-day controller of one or more sites and on-site workforce.
- **Default Permissions**: `site.read`, `attendance.read`, `attendance.correct`, `shift.read`, `roster.read`.
- **Data Scope**: SITE (Only sites they are assigned to).
- **Approval Authority**: First-line approval for site-level attendance exceptions.
- **Use Case**: The operational leader on a specific geographical site, coordinating supervisors.

### 2.9 SUPERVISOR
- **Description**: First-line direct oversight of a crew.
- **Default Permissions**: `attendance.read`, `permission.approve`, `permission.reject`, `roster.read`, `assignment.read`.
- **Data Scope**: TEAM (Only workers assigned under their supervision).
- **Approval Authority**: First-level approval for crew attendance exceptions, late entries, and overtime.
- **Use Case**: The foreman handling daily shift assignments and real-time attendance issue resolution for their squad.

### 2.10 SAFETY_OFFICER
- **Description**: Manages safety inductions, compliance, and asset issuance.
- **Default Permissions**: `training.*`, `safety.*`, `asset.*`, `document.read`.
- **Data Scope**: ORGANIZATION or PROJECT/SITE (Configurable).
- **Approval Authority**: Safety-eligibility gate sign-off.
- **Use Case**: Ensuring compliance with OSH codes, verifying PPE issuance and safety training records before granting site access.

### 2.11 RECRUITER
- **Description**: Manages candidate pipelines and job openings.
- **Default Permissions**: `onboarding.read`, `onboarding.process` (V2 recruitment permissions).
- **Data Scope**: DEPARTMENT (Candidates they manage).
- **Approval Authority**: Hand-off to onboarding.
- **Use Case**: Used primarily in V2 when recruitment modules are introduced to handle candidate tracking.

### 2.12 CONTRACTOR_ADMIN
- **Description**: Vendor managing their own supplied workforce.
- **Default Permissions**: `contractor.read`, `contractor.manage_workers`, `document.upload`.
- **Data Scope**: OWN CONTRACTOR (Strictly limited to their own contracted workers).
- **Approval Authority**: Attestation of own workers' timesheets (V2).
- **Use Case**: An external vendor logging in to update documentation and manage their supplied contract labor.

### 2.13 EMPLOYEE
- **Description**: Standard employee managing their own self-service data.
- **Default Permissions**: `employee.read` (self), `attendance.check_in`, `attendance.check_out`, `leave.request`, `salary.read` (self).
- **Data Scope**: OWN (Their own records only).
- **Approval Authority**: None over others.
- **Use Case**: Permanent, salaried staff working in office or site environments using the self-service web/mobile portal.

### 2.14 WORKER
- **Description**: Site worker using minimal mobile interfaces.
- **Default Permissions**: `attendance.check_in`, `attendance.check_out`, `leave.request`.
- **Data Scope**: OWN (Their own records only).
- **Approval Authority**: None.
- **Use Case**: Direct or contract laborers operating primarily via geofenced and facial-recognition mobile check-in interfaces.

---

## 3. Permission String Catalog

Permissions are defined in a granular `domain.action` format. This catalog is exhaustive.

### Auth
- `auth.impersonate` (Super Admin only, audited)
- `auth.manage_mfa`
- `auth.reset_password`

### Organization
- `organization.read`
- `organization.update`
- `organization.manage_members`
- `organization.manage_settings`
- `organization.view_billing`

### Employee
- `employee.read`
- `employee.create`
- `employee.update`
- `employee.archive`
- `employee.view_salary`
- `employee.manage_device`

### Contractor
- `contractor.read`
- `contractor.create`
- `contractor.update`
- `contractor.manage_workers`

### Project
- `project.read`
- `project.create`
- `project.update`
- `project.manage`
- `project.archive`

### Site
- `site.read`
- `site.create`
- `site.update`
- `site.manage`
- `site.configure_attendance`
- `site.view_headcount`

### Work Assignment
- `assignment.read`
- `assignment.create`
- `assignment.update`
- `assignment.end`

### Shift/Roster
- `shift.read`
- `shift.create`
- `shift.update`
- `roster.read`
- `roster.create`
- `roster.publish`
- `roster.lock`

### Attendance
- `attendance.read`
- `attendance.check_in`
- `attendance.check_out`
- `attendance.correct`
- `attendance.approve_correction`
- `attendance.view_exceptions`

### Permission/Exception
- `permission.read`
- `permission.approve`
- `permission.reject`
- `permission.override`

### Leave
- `leave.read`
- `leave.request`
- `leave.approve`
- `leave.reject`
- `leave.manage_policies`

### Overtime
- `overtime.read`
- `overtime.approve`
- `overtime.reject`

### Salary
- `salary.read`
- `salary.create`
- `salary.update`
- `salary.view_all`
- `salary.manage_structures`

### Payroll
- `payroll.read`
- `payroll.process`
- `payroll.approve`
- `payroll.lock`
- `payroll.view_all`
- `payroll.export_bank_file`

### Document
- `document.read`
- `document.upload`
- `document.verify`
- `document.manage`
- `document.delete`

### Training/Safety
- `training.read`
- `training.assign`
- `training.complete`
- `training.manage`
- `safety.read`
- `safety.manage`
- `safety.approve_induction`
- `safety.log_incident`

### Asset
- `asset.read`
- `asset.assign`
- `asset.manage`
- `asset.retire`

### Compliance
- `compliance.read`
- `compliance.manage_rules`
- `compliance.override_state`

### Report
- `report.read`
- `report.export`
- `report.view_financial`
- `report.view_hr`

### Notification
- `notification.read`
- `notification.manage_templates`
- `notification.send_broadcast`

### Audit
- `audit.read`
- `audit.export`

### Onboarding
- `onboarding.read`
- `onboarding.manage_templates`
- `onboarding.process`
- `onboarding.approve`

### Settings
- `settings.read`
- `settings.update`

### Workforce
- `workforce.read`
- `workforce.manage_requirements`
- `workforce.approve_shortage`

### Muster
- `muster.read`
- `muster.export`
- `muster.sign_off`

### Labour Cost
- `labour_cost.read`
- `labour_cost.export`
- `labour_cost.view_breakdown`

---

## 4. Data Scope Model

Even if a user has the `attendance.read` permission, the *Data Scope* limits which rows they can retrieve. The system defines six hierarchical data scopes:

1. **OWN**: Restricts queries to records where the subject is the authenticated user themselves (e.g., `worker_id = :currentUserId`).
2. **TEAM**: Restricts queries to records involving workers who currently report to the user (resolved via the active `WorkAssignment` where `supervisor_id = :currentUserId`).
3. **SITE**: Restricts queries to records associated with any `Site` where the user is designated as a Site Manager.
4. **PROJECT**: Restricts queries to records associated with any `Project` (and its child sites) where the user is designated as a Project Manager.
5. **DEPARTMENT**: Restricts queries to records within the user's assigned HR departments (mostly used for HR/Recruitment).
6. **ORGANIZATION**: Broadest tenant-level scope. No additional restrictions are applied beyond the fundamental `organization_id = :currentOrgId` rule.

### Scope Resolution at Query Time

Scope resolution is transparently handled by the data access layer (repositories) using parameters injected by the permission guard.

**Example: A Supervisor reading attendance**
1. Request: `GET /api/v1/attendance?date=2026-09-21`
2. Guard checks permission: User has `attendance.read`.
3. Guard resolves scope: User's highest scope for this context is `TEAM`.
4. Guard injects scope filter into Request context.
5. Repository constructs the query dynamically:
   ```sql
   SELECT a.* FROM attendance_sessions a
   INNER JOIN work_assignments wa ON a.work_assignment_id = wa.id
   WHERE wa.organization_id = :orgId
     AND a.date = '2026-09-21'
     AND wa.supervisor_id = :currentUserId;  -- Injected by TEAM scope
   ```

**Example: A Project Manager reading workforce data**
1. Request: `GET /api/v1/workforce?projectId=123`
2. Guard checks permission: User has `workforce.read`.
3. Guard resolves scope: User's scope is `PROJECT`.
4. Guard checks if the provided `projectId` is actually in the user's assigned projects.
5. Repository uses the injected filter:
   ```sql
   SELECT w.* FROM workforce_requirements w
   WHERE w.organization_id = :orgId
     AND w.project_id IN (:userProjectIds); -- Injected by PROJECT scope
   ```

---

## 5. Role → Permission → Scope Matrix

This matrix is the single source of truth for baseline RBAC configuration. 
Scope Key:
- `O` = ORGANIZATION
- `P` = PROJECT
- `S` = SITE
- `T` = TEAM
- `W` = OWN
- `C` = OWN CONTRACTOR
- `-` = No Access

| Domain | Action | OWNER | HR_ADMIN | PAYROLL_ADMIN | FINANCE | PROJECT_MANAGER | SITE_MANAGER | SUPERVISOR | EMPLOYEE | WORKER | CONTRACTOR_ADMIN |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Org** | `organization.read` | O | O | O | O | O | O | O | O | - | C |
| **Org** | `organization.manage_settings` | O | O | - | - | - | - | - | - | - | - |
| **Employee** | `employee.read` | O | O | O | O | P | S | T | W | W | C |
| **Employee** | `employee.create` | O | O | - | - | - | - | - | - | - | - |
| **Employee** | `employee.update` | O | O | - | - | - | - | - | W | - | - |
| **Attendance** | `attendance.read` | O | O | O | - | P | S | T | W | W | C |
| **Attendance** | `attendance.check_in` | O | O | - | - | S | S | T | W | W | - |
| **Attendance** | `attendance.correct` | O | O | - | - | P | S | T | - | - | - |
| **Leave** | `leave.read` | O | O | O | - | P | S | T | W | W | - |
| **Leave** | `leave.request` | O | O | O | O | O | O | O | W | W | - |
| **Leave** | `leave.approve` | O | O | - | - | P | S | T | - | - | - |
| **Leave** | `leave.manage_policies` | O | O | - | - | - | - | - | - | - | - |
| **Payroll** | `payroll.read` | O | - | O | O | - | - | - | - | - | - |
| **Payroll** | `payroll.process` | O | - | O | - | - | - | - | - | - | - |
| **Payroll** | `payroll.approve` | O | - | O | O | - | - | - | - | - | - |
| **Cost** | `labour_cost.read`| O | - | O | O | P | - | - | - | - | - |
| **Salary** | `salary.read` | O | - | O | O | - | - | - | W | - | - |
| **Salary** | `salary.view_all` | O | - | O | - | - | - | - | - | - | - |
| **Project** | `project.read` | O | O | - | O | P | S | - | - | - | C |
| **Project** | `project.manage` | O | - | - | - | P | - | - | - | - | - |
| **Site** | `site.read` | O | O | - | - | P | S | T | W | - | C |
| **Site** | `site.manage` | O | - | - | - | P | S | - | - | - | - |
| **Roster** | `roster.read` | O | O | - | - | P | S | T | W | - | - |
| **Roster** | `roster.publish` | O | - | - | - | P | S | - | - | - | - |
| **Doc** | `document.read` | O | O | O | - | P | S | - | W | - | C |
| **Doc** | `document.upload` | O | O | - | - | P | S | - | W | - | C |
| **Doc** | `document.verify` | O | O | - | - | - | - | - | - | - | - |
| **Contractor** | `contractor.read` | O | O | O | O | P | S | - | - | - | C |
| **Contractor** | `contractor.manage_workers` | O | O | - | - | - | - | - | - | - | C |

---

## 6. Permission Guard Implementation

NestJS implements this RBAC model using custom decorators and a global authentication/authorization guard. The implementation heavily relies on resolving contextual scopes correctly to prevent data leakage.

### 6.1 Decorators

```typescript
import { SetMetadata } from '@nestjs/common';
import { DataScope } from './enums/data-scope.enum';

export const PERMISSIONS_KEY = 'permissions';
export const RequirePermissions = (...permissions: string[]) => SetMetadata(PERMISSIONS_KEY, permissions);

export const SCOPE_KEY = 'scope_override';
export const RequireScope = (scope: DataScope) => SetMetadata(SCOPE_KEY, scope);
```

### 6.2 The Guard

The `PermissionsGuard` runs after the `JwtAuthGuard`. It extracts the user's roles, computes the effective permissions, and determines the highest allowed data scope.

```typescript
import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY, SCOPE_KEY } from './rbac.decorators';
import { DataScope } from './enums/data-scope.enum';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredPermissions) {
      return true; // No specific permissions required, let it pass (Auth Guard already checked JWT)
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user; // Injected by JwtAuthGuard
    
    // In multi-tenant context, roles and permissions are bound to the user's active organization ID
    const activeOrgId = request.headers['x-organization-id'] || user.defaultOrganizationId;
    
    // Retrieve cached user permissions for this org (computed at login/token refresh)
    const userPermissions = user.permissions[activeOrgId] || [];
    
    // Check if user has ALL required permissions
    const hasPermission = requiredPermissions.every(permission => 
      userPermissions.includes(permission) || userPermissions.includes('*') // System Admin override
    );

    if (!hasPermission) {
      throw new ForbiddenException(`Insufficient permissions. Required: ${requiredPermissions.join(', ')}`);
    }

    // Resolve Data Scope
    const requiredScope = this.reflector.getAllAndOverride<DataScope>(SCOPE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const resolvedScope = this.resolveHighestScope(user, requiredPermissions, activeOrgId);
    
    if (requiredScope && this.isScopeLower(resolvedScope, requiredScope)) {
        throw new ForbiddenException('Insufficient data scope configuration.');
    }

    // Inject scope context for the Service/Repository layer to consume
    request.scopeContext = {
      scope: resolvedScope,
      userId: user.id,
      organizationId: activeOrgId,
      departmentIds: user.departmentIds || [],
      projectIds: user.projectIds || [],
      siteIds: user.siteIds || []
    };

    return true;
  }

  private resolveHighestScope(user: any, requiredPermissions: string[], orgId: string): DataScope {
    // Evaluation Logic:
    // 1. If user is OWNER or HR_ADMIN -> ORGANIZATION
    // 2. If user is PROJECT_MANAGER -> PROJECT
    // 3. If user is SITE_MANAGER -> SITE
    // 4. If user is SUPERVISOR -> TEAM
    // 5. Default fallback -> OWN
    
    // In actual implementation, this pulls from the `RoleScope` definitions attached to the permissions cache
    return DataScope.TEAM; // Placeholder for compilation
  }

  private isScopeLower(resolved: DataScope, required: DataScope): boolean {
     // Hierarchy: ORGANIZATION (6) > DEPARTMENT (5) > PROJECT (4) > SITE (3) > TEAM (2) > OWN (1)
     const scopeRank = {
         [DataScope.ORGANIZATION]: 6,
         [DataScope.DEPARTMENT]: 5,
         [DataScope.PROJECT]: 4,
         [DataScope.SITE]: 3,
         [DataScope.TEAM]: 2,
         [DataScope.OWN]: 1,
     };
     return scopeRank[resolved] < scopeRank[required];
  }
}
```

### 6.3 Usage in Controllers

```typescript
@Controller('attendance')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AttendanceController {
  
  @Get()
  @RequirePermissions('attendance.read')
  // No @RequireScope needed; the guard automatically resolves the highest scope and 
  // passes it via `req.scopeContext` to the service.
  async getAttendance(@Req() req, @Query('date') date: string) {
    return this.attendanceService.findWithScope(req.scopeContext, date);
  }
  
  @Post(':id/correct')
  @RequirePermissions('attendance.correct')
  async correctAttendance(@Req() req, @Param('id') id: string, @Body() dto: CorrectionDto) {
    // Service ensures the target record falls within the user's scope Context
    return this.attendanceService.applyCorrection(req.scopeContext, id, dto);
  }
}
```

---

## 7. Dynamic Permission Assignment

Roles in the Construction HRM platform are composable, not strictly fixed one-to-one.

1. **Multiple Roles**: An `organization_member` can hold multiple roles (e.g., `SITE_MANAGER` and `SAFETY_OFFICER`).
2. **Permission Union**: A user's effective permissions are the union of all permissions granted by their assigned roles.
3. **Overrides**: Specific permissions can be explicitly granted or revoked for an individual `organization_member` overriding the role defaults (e.g., granting a specific Site Manager `payroll.read` without making them a Finance user).
4. **Resolution Algorithm**:
   - Start with empty permission set `P`.
   - Add all permissions from Role 1, Role 2... Role N.
   - Remove any permissions explicitly revoked in `organization_member_permission_overrides`.
   - Add any permissions explicitly granted in `organization_member_permission_overrides`.
   - Result is the effective permission string array cached in Redis and JWT.

---

## 8. Scope Resolution Examples

1. **HR Admin reads employee list**:
   - Permission: `employee.read`
   - Scope resolved: `ORGANIZATION`
   - Data Layer Output: `WHERE organization_id = 'org-123'` (No further filters, sees everyone).

2. **Supervisor reads attendance**:
   - Permission: `attendance.read`
   - Scope resolved: `TEAM`
   - Data Layer Output: `INNER JOIN work_assignments wa ON ... WHERE wa.supervisor_id = 'user-abc'` (Only sees active crew).

3. **Project Manager reads labour cost**:
   - Permission: `labour_cost.read`
   - Scope resolved: `PROJECT`
   - Data Layer Output: `WHERE project_id IN (SELECT project_id FROM project_managers WHERE user_id = 'user-abc')` (Only sees their projects).

4. **Employee reads payslips**:
   - Permission: `salary.read`
   - Scope resolved: `OWN`
   - Data Layer Output: `WHERE employee_id = 'emp-xyz'` (Only sees their own compensation).

5. **Contractor Admin reads workers**:
   - Permission: `contractor.read`
   - Scope resolved: `OWN CONTRACTOR`
   - Data Layer Output: `WHERE contractor_id = (SELECT contractor_id FROM contractor_users WHERE user_id = 'user-abc')` (Only sees workers explicitly linked to their vendor entity).

---

## 9. Approval Authority

Data read/write permissions dictate what you can *see* and *edit*. **Approval Authority** dictates what you can *authorize*. This is handled by the Generic Workflow Engine (`39_WORKFLOW_ENGINE.md`).

- `permission.approve`: Used for late/early/missing checkout exceptions.
- `leave.approve`: Used for formal leave requests.
- `payroll.approve`: Used for finalizing a payroll run.

Authority is highly dynamic and context-dependent. It is derived from the **Work Assignment** (`10_WORK_ASSIGNMENT.md`).

**Example: Leave Approval**
1. Worker A submits a leave request.
2. Worker A's active `WorkAssignment` indicates they are on Site B, reporting to Supervisor C.
3. The Workflow Engine determines the first approver is Supervisor C.
4. If Supervisor C lacks the `leave.approve` permission (due to custom role config), the system escalates to Site Manager D.
5. Even if Site Manager E (from a different site) has the `leave.approve` permission, they cannot approve Worker A's leave because they lack the *Authority* (not in the reporting chain for that Work Assignment).

---

## 10. Tenant Isolation in RBAC

Tenant isolation (ADR-005) is the paramount security requirement. No user can see data from another tenant, even if they possess the `organization.read` permission. The platform utilizes defense-in-depth:

1. **JWT Organization Claim**: The active session token explicitly contains `organization_id`. The client application cannot arbitrarily change this.
2. **NestJS Guard (Application Layer)**: The `PermissionsGuard` enforces that the `scopeContext` provided to repositories strictly binds to the JWT's `organization_id`.
3. **Prisma Middleware (ORM Layer)**: A Prisma extension automatically injects `WHERE organization_id = currentOrgId` into all queries targeting tenant-aware models.
4. **PostgreSQL RLS (Database Layer)**: Row-Level Security policies provide the final fail-safe. At the start of a transaction, `set_config('app.current_tenant', 'org-123', true)` is executed. If application code completely bypasses Prisma and writes raw SQL without a WHERE clause, the database itself rejects rows where `organization_id != app.current_tenant`.

**Super Admin Access**: Super Admins do not bypass RLS dynamically. Instead, they utilize an "Impersonate Tenant" workflow that generates an ephemeral JWT scoped strictly to the target tenant, creating an indelible `audit_log` entry.

---

## 11. Database Schema for RBAC

The physical database structures supporting this model are lean and optimized for fast query execution.

```sql
-- Core Role definitions
CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(50) NOT NULL,
    description TEXT,
    is_system BOOLEAN DEFAULT false, -- True for standard 14 roles
    organization_id UUID NULL REFERENCES organizations(id), -- Null for system roles, populated for custom tenant roles
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Granular permissions inventory
CREATE TABLE permissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    key VARCHAR(100) UNIQUE NOT NULL, -- e.g., 'attendance.read'
    description TEXT,
    module VARCHAR(50) NOT NULL -- e.g., 'Attendance', 'Payroll'
);

-- Mapping roles to permissions
CREATE TABLE role_permissions (
    role_id UUID REFERENCES roles(id) ON DELETE CASCADE,
    permission_id UUID REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

-- Assigning roles to members
CREATE TABLE organization_member_roles (
    member_id UUID REFERENCES organization_members(id) ON DELETE CASCADE,
    role_id UUID REFERENCES roles(id) ON DELETE CASCADE,
    PRIMARY KEY (member_id, role_id)
);

-- Explicit overrides per member
CREATE TABLE organization_member_permission_overrides (
    member_id UUID REFERENCES organization_members(id) ON DELETE CASCADE,
    permission_id UUID REFERENCES permissions(id) ON DELETE CASCADE,
    granted BOOLEAN NOT NULL, -- True to grant, False to explicitly revoke
    PRIMARY KEY (member_id, permission_id)
);
```

### 11.1 Supporting Scope Schema

To resolve `PROJECT` and `SITE` scopes effectively:

```sql
CREATE TABLE project_managers (
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (project_id, user_id)
);

CREATE TABLE site_managers (
    site_id UUID REFERENCES project_sites(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (site_id, user_id)
);
```

### Performance Optimization
Because evaluating `organization_member_roles` and `organization_member_permission_overrides` on every API request is expensive, the computed effective permissions string array is embedded directly into the JWT (if small enough) or cached in Redis keyed by `session_token`. When overrides change, the HR Admin triggers an event that invalidates the cached permissions, forcing the user's next request to recompute and re-cache.
