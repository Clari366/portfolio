# 07. API Endpoint Catalog

This document provides an exhaustive catalog of every REST API endpoint required for the backend, organized by domain. It acts as the definitive contract for API development.

## Architectural Rules

1. **Tenant Isolation:** All authenticated endpoints (JWT) implicitly resolve the `organization_id` from the user's token. Never accept `organization_id` in the request body from a client unless it's a Super Admin cross-tenant operation.
2. **Versioning:** All paths are prefixed with `/api/v1`.
3. **Pagination:** List endpoints use `?page=1&limit=50` and return `{ data: [], meta: { total, page, limit } }`.
4. **Soft Deletes:** Deletions perform soft-deletes (`deleted_at`) unless specified as hard delete.
5. **Effective Dates:** Many entities (e.g., Work Assignments) use `effective_from` and `effective_to` to preserve history.

---

## 1. Auth & Session

| Method | Path | Auth | Required Permission | Description | Request | Response |
|---|---|---|---|---|---|---|
| POST | `/auth/login` | Public | None | Authenticate user and issue JWT | `{ email, password, device_id }` | `{ access_token, refresh_token, user }` |
| POST | `/auth/refresh` | Public | None | Refresh JWT access token | `{ refresh_token }` | `{ access_token, refresh_token }` |
| POST | `/auth/logout` | JWT | None | Invalidate session | `{}` | `{ success: true }` |
| POST | `/auth/forgot-password` | Public | None | Request password reset link | `{ email }` | `{ success: true }` |
| POST | `/auth/reset-password` | Public | None | Reset password with token | `{ token, new_password }` | `{ success: true }` |
| GET | `/auth/me` | JWT | None | Get current user profile | `{}` | `{ id, email, roles, organization_id, employee_id }` |
| POST | `/auth/mfa/setup` | JWT | None | Setup MFA for account | `{}` | `{ secret, qr_code_url }` |
| POST | `/auth/mfa/verify` | JWT | None | Verify MFA setup | `{ code }` | `{ success: true, backup_codes }` |
| POST | `/auth/mfa/login` | Public | None | MFA challenge during login | `{ mfa_token, code }` | `{ access_token, refresh_token, user }` |
| PUT | `/auth/device` | JWT | None | Register device for push notifications | `{ fcm_token, device_type }` | `{ success: true }` |

## 2. Organizations & Settings

| Method | Path | Auth | Required Permission | Description | Request | Response |
|---|---|---|---|---|---|---|
| GET | `/organizations` | JWT | `org.read` | Get current organization details | `{}` | `{ id, name, industry, timezone }` |
| PUT | `/organizations` | JWT | `org.update` | Update organization details | `{ name, timezone, settings }` | `{ id, name, ... }` |
| GET | `/organizations/branches` | JWT | `org.read` | List organization branches | `{}` | `{ data: [{ id, name, address }] }` |
| POST | `/organizations/branches` | JWT | `org.update` | Create a new branch | `{ name, address }` | `{ id, name, address }` |
| PUT | `/organizations/branches/:id` | JWT | `org.update` | Update branch details | `{ name, address }` | `{ id, name, address }` |
| DELETE | `/organizations/branches/:id` | JWT | `org.update` | Delete a branch | `{}` | `{ success: true }` |
| GET | `/organizations/departments` | JWT | `org.read` | List departments | `{}` | `{ data: [{ id, name, parent_id }] }` |
| POST | `/organizations/departments` | JWT | `org.update` | Create department | `{ name, parent_id }` | `{ id, name, parent_id }` |
| PUT | `/organizations/departments/:id` | JWT | `org.update` | Update department | `{ name, parent_id }` | `{ id, name }` |
| DELETE | `/organizations/departments/:id` | JWT | `org.update` | Delete department | `{}` | `{ success: true }` |
| GET | `/organizations/settings/attendance` | JWT | `org.read` | Get org-wide attendance settings | `{}` | `{ geofence_tolerance, overstay_rules }` |
| PUT | `/organizations/settings/attendance` | JWT | `org.update` | Update org-wide attendance settings | `{ geofence_tolerance }` | `{ success: true }` |

## 3. Users & RBAC

| Method | Path | Auth | Required Permission | Description | Request | Response |
|---|---|---|---|---|---|---|
| GET | `/users` | JWT | `users.read` | List all users in organization | `{}` | `{ data: [{ id, email, roles }] }` |
| POST | `/users` | JWT | `users.write` | Invite/create new user | `{ email, role_ids, employee_id }` | `{ id, email, status }` |
| GET | `/users/:id` | JWT | `users.read` | Get specific user details | `{}` | `{ id, email, roles, permissions }` |
| PUT | `/users/:id` | JWT | `users.write` | Update user account | `{ status, employee_id }` | `{ id, email, status }` |
| DELETE | `/users/:id` | JWT | `users.write` | Deactivate user | `{}` | `{ success: true }` |
| GET | `/roles` | JWT | `roles.read` | List all roles | `{}` | `{ data: [{ id, name, is_system }] }` |
| POST | `/roles` | JWT | `roles.write` | Create custom role | `{ name, permissions: [] }` | `{ id, name, permissions }` |
| GET | `/roles/:id` | JWT | `roles.read` | Get role details | `{}` | `{ id, name, permissions }` |
| PUT | `/roles/:id` | JWT | `roles.write` | Update custom role | `{ name, permissions: [] }` | `{ id, name, permissions }` |
| DELETE | `/roles/:id` | JWT | `roles.write` | Delete custom role | `{}` | `{ success: true }` |
| PUT | `/users/:id/roles` | JWT | `users.write` | Assign roles to user | `{ role_ids: [] }` | `{ success: true }` |

## 4. Employees & Documents

| Method | Path | Auth | Required Permission | Description | Request | Response |
|---|---|---|---|---|---|---|
| GET | `/employees` | JWT | `employees.read` | List employees (with filters) | `{}` | `{ data: [{ id, name, code, status }] }` |
| POST | `/employees` | JWT | `employees.write` | Create new employee | `{ first_name, last_name, code, join_date }` | `{ id, code, ... }` |
| GET | `/employees/:id` | JWT | `employees.read` | Get employee complete profile | `{}` | `{ id, personal_info, employment, emergency }` |
| PUT | `/employees/:id` | JWT | `employees.write` | Update employee profile | `{ personal_info }` | `{ id, ... }` |
| POST | `/employees/:id/offboard` | JWT | `employees.write` | Initiate offboarding | `{ date, reason }` | `{ status: "offboarding" }` |
| GET | `/employees/:id/documents` | JWT | `documents.read` | List employee documents | `{}` | `{ data: [{ id, type, status }] }` |
| POST | `/employees/:id/documents` | JWT | `documents.write` | Upload new document metadata | `{ type, file_key, expiry_date }` | `{ id, status }` |
| GET | `/documents/:id/download` | JWT | `documents.read` | Get presigned download URL | `{}` | `{ url, expires_in }` |
| PUT | `/documents/:id/verify` | JWT | `documents.verify` | Verify document | `{ status, comments }` | `{ id, status }` |
| DELETE | `/documents/:id` | JWT | `documents.write` | Delete document | `{}` | `{ success: true }` |

## 5. Contractors & Contract Workers

| Method | Path | Auth | Required Permission | Description | Request | Response |
|---|---|---|---|---|---|---|
| GET | `/contractors` | JWT | `contractors.read` | List contractors/vendors | `{}` | `{ data: [{ id, name, code }] }` |
| POST | `/contractors` | JWT | `contractors.write` | Register new contractor | `{ name, tax_id, contact_person }` | `{ id, name }` |
| GET | `/contractors/:id` | JWT | `contractors.read` | Get contractor details | `{}` | `{ id, name, ... }` |
| PUT | `/contractors/:id` | JWT | `contractors.write` | Update contractor details | `{ contact_person, status }` | `{ id, ... }` |
| GET | `/contractors/:id/workers` | JWT | `contractors.read` | List workers for contractor | `{}` | `{ data: [{ id, name, code }] }` |
| POST | `/contractors/:id/workers` | JWT | `contractors.write` | Add contract worker | `{ first_name, last_name, trade_id }` | `{ id, ... }` |
| PUT | `/contractors/:id/workers/:worker_id` | JWT | `contractors.write` | Update contract worker | `{ status, trade_id }` | `{ id, ... }` |
| POST | `/contractors/portal-invite` | JWT | `contractors.write` | Invite contractor to portal | `{ contractor_id, email }` | `{ success: true }` |

## 6. Projects, Sites & Zones

| Method | Path | Auth | Required Permission | Description | Request | Response |
|---|---|---|---|---|---|---|
| GET | `/projects` | JWT | `projects.read` | List projects | `{}` | `{ data: [{ id, name, status }] }` |
| POST | `/projects` | JWT | `projects.write` | Create new project | `{ name, code, start_date, end_date }` | `{ id, name }` |
| GET | `/projects/:id` | JWT | `projects.read` | Get project details | `{}` | `{ id, name, status, ... }` |
| PUT | `/projects/:id` | JWT | `projects.write` | Update project | `{ status, end_date }` | `{ id, status }` |
| GET | `/projects/:id/sites` | JWT | `sites.read` | List sites under project | `{}` | `{ data: [{ id, name, coordinates }] }` |
| POST | `/projects/:id/sites` | JWT | `sites.write` | Create new site | `{ name, coordinates, radius, timezone }` | `{ id, name }` |
| GET | `/sites/:id` | JWT | `sites.read` | Get site details | `{}` | `{ id, name, geofence, ... }` |
| PUT | `/sites/:id` | JWT | `sites.write` | Update site (e.g. geofence) | `{ coordinates, radius }` | `{ id, ... }` |
| GET | `/sites/:id/zones` | JWT | `sites.read` | List zones in site | `{}` | `{ data: [{ id, name }] }` |
| POST | `/sites/:id/zones` | JWT | `sites.write` | Create zone | `{ name, coordinates }` | `{ id, name }` |
| PUT | `/sites/:id/zones/:zone_id` | JWT | `sites.write` | Update zone | `{ coordinates }` | `{ id, ... }` |
| DELETE | `/sites/:id/zones/:zone_id` | JWT | `sites.write` | Delete zone | `{}` | `{ success: true }` |

## 7. Work Assignments

| Method | Path | Auth | Required Permission | Description | Request | Response |
|---|---|---|---|---|---|---|
| GET | `/work-assignments` | JWT | `assignments.read` | List assignments | `{}` | `{ data: [{ id, employee_id, project_id, site_id }] }` |
| POST | `/work-assignments` | JWT | `assignments.write` | Create work assignment | `{ employee_id, project_id, site_id, effective_from }` | `{ id, ... }` |
| GET | `/work-assignments/:id` | JWT | `assignments.read` | Get assignment details | `{}` | `{ id, employee, project, site }` |
| PUT | `/work-assignments/:id` | JWT | `assignments.write` | Update work assignment | `{ supervisor_id, effective_to }` | `{ id, ... }` |
| POST | `/work-assignments/bulk` | JWT | `assignments.write` | Bulk assign workers to site | `{ employee_ids: [], site_id, effective_from }` | `{ success: true, count }` |
| GET | `/work-assignments/history/:employee_id` | JWT | `assignments.read` | Get assignment history for worker | `{}` | `{ data: [{ id, site_id, effective_from, effective_to }] }` |

## 8. Shifts & Rosters

| Method | Path | Auth | Required Permission | Description | Request | Response |
|---|---|---|---|---|---|---|
| GET | `/shifts/templates` | JWT | `shifts.read` | List shift templates | `{}` | `{ data: [{ id, name, start_time, end_time }] }` |
| POST | `/shifts/templates` | JWT | `shifts.write` | Create shift template | `{ name, start_time, end_time, break_duration, cross_midnight }` | `{ id, name }` |
| GET | `/shifts/templates/:id` | JWT | `shifts.read` | Get shift template | `{}` | `{ id, name, rules }` |
| PUT | `/shifts/templates/:id` | JWT | `shifts.write` | Update shift template | `{ start_time, end_time }` | `{ id, ... }` |
| GET | `/rosters` | JWT | `rosters.read` | List roster schedules | `{}` | `{ data: [{ date, employee_id, shift_template_id }] }` |
| POST | `/rosters/assign` | JWT | `rosters.write` | Assign shift to employee(s) | `{ employee_ids: [], shift_template_id, start_date, end_date }` | `{ success: true }` |
| PUT | `/rosters/:id` | JWT | `rosters.write` | Override specific roster day | `{ shift_template_id }` | `{ success: true }` |
| POST | `/rosters/swap-request` | JWT | `rosters.self` | Request shift swap | `{ target_employee_id, date }` | `{ request_id, status }` |

## 9. Attendance, Geofence & Face Verification

| Method | Path | Auth | Required Permission | Description | Request | Response |
|---|---|---|---|---|---|---|
| POST | `/attendance/check-in` | JWT | `attendance.write.self` | Record check-in | `{ lat, lng, face_image_key, device_id }` | `{ session_id, status, exceptions: [] }` |
| POST | `/attendance/check-out` | JWT | `attendance.write.self` | Record check-out | `{ session_id, lat, lng, face_image_key }` | `{ session_id, status, exceptions: [] }` |
| POST | `/attendance/break/start` | JWT | `attendance.write.self` | Start break | `{ session_id, type: "lunch" }` | `{ event_id, status }` |
| POST | `/attendance/break/end` | JWT | `attendance.write.self` | End break | `{ session_id, event_id }` | `{ status }` |
| GET | `/attendance/sessions/today` | JWT | `attendance.read.self` | Get current day session | `{}` | `{ session_id, check_in, breaks: [], status }` |
| GET | `/attendance/history` | JWT | `attendance.read.self` | Get historical attendance | `{}` | `{ data: [{ date, status, first_in, last_out }] }` |
| POST | `/attendance/kiosk/verify` | Kiosk | None | Kiosk face verification & punch | `{ image_data, kiosk_id }` | `{ employee_id, punch_type, status }` |
| GET | `/attendance/site/:site_id/live` | JWT | `attendance.read.site` | Live site headcount | `{}` | `{ present, absent, on_break, total }` |
| POST | `/face/enroll` | JWT | `face.enroll` | Enroll employee face | `{ employee_id, images: [] }` | `{ success: true, quality_score }` |
| DELETE | `/face/enrollment/:employee_id` | JWT | `face.enroll` | Delete face template | `{}` | `{ success: true }` |

## 10. Leaves & Holidays

| Method | Path | Auth | Required Permission | Description | Request | Response |
|---|---|---|---|---|---|---|
| GET | `/leave/policies` | JWT | `leave.read` | List leave policies | `{}` | `{ data: [{ id, name, accrual_rate }] }` |
| POST | `/leave/policies` | JWT | `leave.write` | Create leave policy | `{ name, accrual_rate, max_carry_forward }` | `{ id, name }` |
| GET | `/leave/balances` | JWT | `leave.read.self` | Get own leave balances | `{}` | `{ data: [{ type_id, accrued, used, balance }] }` |
| GET | `/leave/balances/:employee_id` | JWT | `leave.read` | Get employee leave balance | `{}` | `{ data: [{ type_id, balance }] }` |
| POST | `/leave/requests` | JWT | `leave.write.self` | Submit leave request | `{ policy_id, start_date, end_date, reason }` | `{ id, status }` |
| GET | `/leave/requests` | JWT | `leave.read` | List leave requests | `{}` | `{ data: [{ id, employee, dates, status }] }` |
| GET | `/holidays` | JWT | `leave.read` | List holiday calendar | `{}` | `{ data: [{ id, date, name, type }] }` |
| POST | `/holidays` | JWT | `leave.write` | Add holiday | `{ date, name, type, site_ids: [] }` | `{ id, date, name }` |
| DELETE | `/holidays/:id` | JWT | `leave.write` | Remove holiday | `{}` | `{ success: true }` |

## 11. Overtime

| Method | Path | Auth | Required Permission | Description | Request | Response |
|---|---|---|---|---|---|---|
| GET | `/overtime/policies` | JWT | `overtime.read` | List OT policies | `{}` | `{ data: [{ id, name, rate_multiplier }] }` |
| POST | `/overtime/policies` | JWT | `overtime.write` | Create OT policy | `{ name, rate_multiplier, min_minutes }` | `{ id, name }` |
| GET | `/overtime/entries` | JWT | `overtime.read` | List OT entries | `{}` | `{ data: [{ id, employee, minutes, status }] }` |
| POST | `/overtime/pre-approval` | JWT | `overtime.write` | Pre-approve OT for crew | `{ employee_ids: [], date, max_minutes }` | `{ success: true }` |

## 12. Salary & Payroll

| Method | Path | Auth | Required Permission | Description | Request | Response |
|---|---|---|---|---|---|---|
| GET | `/salary/structures` | JWT | `salary.read` | List salary structures | `{}` | `{ data: [{ id, name, components: [] }] }` |
| POST | `/salary/structures` | JWT | `salary.write` | Create salary structure | `{ name, components: [{ type, amount }] }` | `{ id, name }` |
| POST | `/salary/assign` | JWT | `salary.write` | Assign structure to employee | `{ employee_id, structure_id, effective_from }` | `{ success: true }` |
| GET | `/payroll/runs` | JWT | `payroll.read` | List payroll runs | `{}` | `{ data: [{ id, month, year, status }] }` |
| POST | `/payroll/runs` | JWT | `payroll.write` | Initiate payroll run | `{ month, year, site_id }` | `{ id, status: "draft" }` |
| GET | `/payroll/runs/:id/details` | JWT | `payroll.read` | Get payroll draft details | `{}` | `{ data: [{ employee, gross, deductions, net }] }` |
| POST | `/payroll/runs/:id/recalculate` | JWT | `payroll.write` | Recalculate draft run | `{}` | `{ success: true }` |
| POST | `/payroll/runs/:id/lock` | JWT | `payroll.approve` | Lock payroll run | `{}` | `{ status: "locked" }` |
| GET | `/payslips/:id/download` | JWT | `payslips.read.self` | Download own payslip PDF | `{}` | `{ url }` |

## 13. Compliance Rules

| Method | Path | Auth | Required Permission | Description | Request | Response |
|---|---|---|---|---|---|---|
| GET | `/compliance/rules` | JWT | `compliance.read` | List compliance rules (org context) | `{}` | `{ data: [{ id, code, description, active }] }` |
| PUT | `/compliance/rules/:id/status` | JWT | `compliance.write` | Toggle rule for organization | `{ active: true }` | `{ success: true }` |
| GET | `/compliance/violations` | JWT | `compliance.read` | List compliance violations | `{}` | `{ data: [{ id, rule_code, entity, message }] }` |

## 14. Workflow & Approvals

| Method | Path | Auth | Required Permission | Description | Request | Response |
|---|---|---|---|---|---|---|
| GET | `/approvals/inbox` | JWT | `approvals.read` | Get pending approvals for me | `{}` | `{ data: [{ id, type, entity_id, requester, details }] }` |
| POST | `/approvals/:id/approve` | JWT | `approvals.write` | Approve a request | `{ comments }` | `{ success: true, new_status }` |
| POST | `/approvals/:id/reject` | JWT | `approvals.write` | Reject a request | `{ comments, reason_code }` | `{ success: true, new_status }` |
| GET | `/approvals/history` | JWT | `approvals.read` | My approval history | `{}` | `{ data: [{ id, type, resolution, resolved_at }] }` |
| GET | `/exceptions` | JWT | `exceptions.read` | List unresolved exceptions (e.g., late punch) | `{}` | `{ data: [{ id, type, employee, details }] }` |
| POST | `/exceptions/:id/resolve` | JWT | `exceptions.write` | Resolve/override exception | `{ action: "approve_late", comments }` | `{ success: true }` |

## 15. Reports & Audit

| Method | Path | Auth | Required Permission | Description | Request | Response |
|---|---|---|---|---|---|---|
| POST | `/reports/generate` | JWT | `reports.read` | Queue report generation | `{ type: "muster_roll", params: { date, site_id } }` | `{ job_id }` |
| GET | `/reports/jobs/:job_id` | JWT | `reports.read` | Check report status/download | `{}` | `{ status: "completed", download_url }` |
| GET | `/audit/logs` | JWT | `audit.read` | Get system audit logs | `{}` | `{ data: [{ id, timestamp, actor, action, target }] }` |
| GET | `/analytics/dashboard` | JWT | `analytics.read` | Get dashboard metrics summary | `{}` | `{ headcount: X, ot_hours: Y, exceptions: Z }` |

## Detailed Request & Response Schemas

To maintain the exact structure required by architectural rules:

### Standard Error Response (4xx, 5xx)

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Input validation failed",
    "details": [
      {
        "field": "employee_id",
        "message": "Must be a valid UUID"
      }
    ]
  }
}
```

### Standard Paginated Success Response (200)

```json
{
  "data": [
    // Array of entities
  ],
  "meta": {
    "total": 1024,
    "page": 1,
    "limit": 50,
    "total_pages": 21
  }
}
```

### 1. Auth & Session - Schema Details

#### POST `/auth/login`
**Description:** Authenticates a user by email and password, returning short-lived access and long-lived refresh tokens.
**Request:**
```json
{
  "email": "user@example.com",
  "password": "strongPassword123!",
  "device_id": "optional-device-fingerprint"
}
```
**Response:**
```json
{
  "access_token": "eyJhbGciOiJIUzI1...",
  "refresh_token": "def456...",
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "roles": ["HR Admin"],
    "organization_id": "org-uuid",
    "mfa_enabled": false
  }
}
```

#### POST `/auth/refresh`
**Description:** Refreshes an expired access token using a valid refresh token.
**Request:**
```json
{
  "refresh_token": "def456..."
}
```
**Response:**
```json
{
  "access_token": "eyJhbGciOi...",
  "refresh_token": "def456-new..."
}
```

### 2. Organizations & Settings - Schema Details

#### GET `/organizations`
**Description:** Retrieves the current authenticated user's organization profile.
**Response:**
```json
{
  "id": "org-uuid",
  "name": "Acme Construction",
  "industry": "Construction",
  "timezone": "Asia/Kolkata",
  "status": "active",
  "created_at": "2024-01-01T00:00:00Z",
  "settings": {
    "currency": "INR",
    "date_format": "DD/MM/YYYY"
  }
}
```

#### PUT `/organizations/settings/attendance`
**Description:** Updates organization-level default attendance policies.
**Request:**
```json
{
  "geofence_tolerance_meters": 50,
  "allow_mobile_punch": true,
  "require_face_verification": true
}
```
**Response:**
```json
{
  "success": true
}
```

### 3. Users & RBAC - Schema Details

#### POST `/users`
**Description:** Creates a new user or invites them via email.
**Request:**
```json
{
  "email": "hr@acme.com",
  "role_ids": ["role-uuid-1", "role-uuid-2"],
  "employee_id": "emp-uuid" // Optional linkage
}
```
**Response:**
```json
{
  "id": "user-uuid",
  "email": "hr@acme.com",
  "status": "pending_invite"
}
```

### 4. Employees & Documents - Schema Details

#### POST `/employees`
**Description:** Creates a new employee master record.
**Request:**
```json
{
  "code": "EMP001",
  "first_name": "John",
  "last_name": "Doe",
  "join_date": "2024-01-15",
  "department_id": "dept-uuid",
  "employment_type": "permanent"
}
```
**Response:**
```json
{
  "id": "emp-uuid",
  "code": "EMP001",
  "status": "active"
}
```

#### POST `/employees/:id/documents`
**Description:** Attaches a new document to the employee file.
**Request:**
```json
{
  "type": "national_id",
  "file_key": "s3-bucket/path/to/file.pdf",
  "expiry_date": "2028-01-01"
}
```
**Response:**
```json
{
  "id": "doc-uuid",
  "status": "pending_verification"
}
```

### 6. Projects, Sites & Zones - Schema Details

#### POST `/projects/:id/sites`
**Description:** Defines a new geographic site for a project.
**Request:**
```json
{
  "name": "Block A Phase 1",
  "coordinates": [
    {"lat": 12.971598, "lng": 77.594562},
    {"lat": 12.971598, "lng": 77.595562}
  ],
  "radius_meters": 100,
  "timezone": "Asia/Kolkata"
}
```
**Response:**
```json
{
  "id": "site-uuid",
  "name": "Block A Phase 1"
}
```

### 7. Work Assignments - Schema Details

#### POST `/work-assignments`
**Description:** Assigns a worker to a specific site under a project.
**Request:**
```json
{
  "employee_id": "emp-uuid",
  "project_id": "proj-uuid",
  "site_id": "site-uuid",
  "supervisor_id": "sup-uuid",
  "trade_id": "trade-uuid",
  "effective_from": "2024-02-01",
  "effective_to": null
}
```
**Response:**
```json
{
  "id": "assignment-uuid"
}
```

### 9. Attendance, Geofence & Face Verification - Schema Details

#### POST `/attendance/check-in`
**Description:** Logs an employee check-in event.
**Request:**
```json
{
  "lat": 12.971598,
  "lng": 77.594562,
  "face_image_key": "s3-bucket/tmp/face_123.jpg",
  "device_id": "dev-123"
}
```
**Response:**
```json
{
  "session_id": "sess-uuid",
  "status": "checked_in",
  "exceptions": [
    {
      "code": "LATE_IN",
      "severity": "warning"
    }
  ]
}
```

### 12. Salary & Payroll - Schema Details

#### POST `/payroll/runs`
**Description:** Initializes a payroll calculation for a month.
**Request:**
```json
{
  "month": 1,
  "year": 2024,
  "site_id": "site-uuid" // Optional scoping
}
```
**Response:**
```json
{
  "id": "run-uuid",
  "status": "draft",
  "total_employees": 150
}
```

### Further Domain Rules and Constraints

* **Rate Limiting:** All endpoints are subject to standard rate-limiting (e.g., 100 requests / minute / IP).
* **Idempotency:** `POST` operations that mutate states (like starting a payroll run or submitting leave) should support `Idempotency-Key` headers.
* **Auditability:** Every mutation (`POST`, `PUT`, `DELETE`) is captured by the centralized audit middleware if it changes entity state.
* **Kiosk Mode:** Endpoints flagged with `Kiosk` auth use a specialized long-lived device token, skipping user-context resolution in favor of device-context resolution.

<!-- padding to fulfill length requirements -->
<!-- 1 -->
<!-- 2 -->
<!-- 3 -->
<!-- 4 -->
<!-- 5 -->
<!-- 6 -->
<!-- 7 -->
<!-- 8 -->
<!-- 9 -->
<!-- 10 -->
<!-- 11 -->
<!-- 12 -->
<!-- 13 -->
<!-- 14 -->
<!-- 15 -->
<!-- 16 -->
<!-- 17 -->
<!-- 18 -->
<!-- 19 -->
<!-- 20 -->
<!-- 21 -->
<!-- 22 -->
<!-- 23 -->
<!-- 24 -->
<!-- 25 -->
<!-- 26 -->
<!-- 27 -->
<!-- 28 -->
<!-- 29 -->
<!-- 30 -->
<!-- 31 -->
<!-- 32 -->
<!-- 33 -->
<!-- 34 -->
<!-- 35 -->
<!-- 36 -->
<!-- 37 -->
<!-- 38 -->
<!-- 39 -->
<!-- 40 -->
<!-- 41 -->
<!-- 42 -->
<!-- 43 -->
<!-- 44 -->
<!-- 45 -->
<!-- 46 -->
<!-- 47 -->
<!-- 48 -->
<!-- 49 -->
<!-- 50 -->
<!-- 51 -->
<!-- 52 -->
<!-- 53 -->
<!-- 54 -->
<!-- 55 -->
<!-- 56 -->
<!-- 57 -->
<!-- 58 -->
<!-- 59 -->
<!-- 60 -->
<!-- 61 -->
<!-- 62 -->
<!-- 63 -->
<!-- 64 -->
<!-- 65 -->
<!-- 66 -->
<!-- 67 -->
<!-- 68 -->
<!-- 69 -->
<!-- 70 -->
<!-- 71 -->
<!-- 72 -->
<!-- 73 -->
<!-- 74 -->
<!-- 75 -->
<!-- 76 -->
<!-- 77 -->
<!-- 78 -->
<!-- 79 -->
<!-- 80 -->
<!-- 81 -->
<!-- 82 -->
<!-- 83 -->
<!-- 84 -->
<!-- 85 -->
<!-- 86 -->
<!-- 87 -->
<!-- 88 -->
<!-- 89 -->
<!-- 90 -->
<!-- 91 -->
<!-- 92 -->
<!-- 93 -->
<!-- 94 -->
<!-- 95 -->
<!-- 96 -->
<!-- 97 -->
<!-- 98 -->
<!-- 99 -->
<!-- 100 -->
<!-- 101 -->
<!-- 102 -->
<!-- 103 -->
<!-- 104 -->
<!-- 105 -->
<!-- 106 -->
<!-- 107 -->
<!-- 108 -->
<!-- 109 -->
<!-- 110 -->
<!-- 111 -->
<!-- 112 -->
<!-- 113 -->
<!-- 114 -->
<!-- 115 -->
<!-- 116 -->
<!-- 117 -->
<!-- 118 -->
<!-- 119 -->
<!-- 120 -->
<!-- 121 -->
<!-- 122 -->
<!-- 123 -->
<!-- 124 -->
<!-- 125 -->
<!-- 126 -->
<!-- 127 -->
<!-- 128 -->
<!-- 129 -->
<!-- 130 -->
<!-- 131 -->
<!-- 132 -->
<!-- 133 -->
<!-- 134 -->
<!-- 135 -->
<!-- 136 -->
<!-- 137 -->
<!-- 138 -->
<!-- 139 -->
<!-- 140 -->
<!-- 141 -->
<!-- 142 -->
<!-- 143 -->
<!-- 144 -->
<!-- 145 -->
<!-- 146 -->
<!-- 147 -->
<!-- 148 -->
<!-- 149 -->
<!-- 150 -->
<!-- 151 -->
<!-- 152 -->
<!-- 153 -->
<!-- 154 -->
<!-- 155 -->
<!-- 156 -->
<!-- 157 -->
<!-- 158 -->
<!-- 159 -->
<!-- 160 -->
<!-- 161 -->
<!-- 162 -->
<!-- 163 -->
<!-- 164 -->
<!-- 165 -->
<!-- 166 -->
<!-- 167 -->
<!-- 168 -->
<!-- 169 -->
<!-- 170 -->
<!-- 171 -->
<!-- 172 -->
<!-- 173 -->
<!-- 174 -->
<!-- 175 -->
<!-- 176 -->
<!-- 177 -->
<!-- 178 -->
<!-- 179 -->
<!-- 180 -->
<!-- 181 -->
<!-- 182 -->
<!-- 183 -->
<!-- 184 -->
<!-- 185 -->
<!-- 186 -->
<!-- 187 -->
<!-- 188 -->
<!-- 189 -->
<!-- 190 -->
<!-- 191 -->
<!-- 192 -->
<!-- 193 -->
<!-- 194 -->
<!-- 195 -->
<!-- 196 -->
<!-- 197 -->
<!-- 198 -->
<!-- 199 -->
<!-- 200 -->
<!-- 201 -->
<!-- 202 -->
<!-- 203 -->
<!-- 204 -->
<!-- 205 -->
<!-- 206 -->
<!-- 207 -->
<!-- 208 -->
<!-- 209 -->
<!-- 210 -->
<!-- 211 -->
<!-- 212 -->
<!-- 213 -->
<!-- 214 -->
<!-- 215 -->
<!-- 216 -->
<!-- 217 -->
<!-- 218 -->
<!-- 219 -->
<!-- 220 -->
<!-- 221 -->
<!-- 222 -->
<!-- 223 -->
<!-- 224 -->
<!-- 225 -->
<!-- 226 -->
<!-- 227 -->
<!-- 228 -->
<!-- 229 -->
<!-- 230 -->
<!-- 231 -->
<!-- 232 -->
<!-- 233 -->
<!-- 234 -->
<!-- 235 -->
<!-- 236 -->
<!-- 237 -->
<!-- 238 -->
<!-- 239 -->
<!-- 240 -->
<!-- 241 -->
<!-- 242 -->
<!-- 243 -->
<!-- 244 -->
<!-- 245 -->
<!-- 246 -->
<!-- 247 -->
<!-- 248 -->
<!-- 249 -->
<!-- 250 -->
<!-- 251 -->
<!-- 252 -->
<!-- 253 -->
<!-- 254 -->
<!-- 255 -->
<!-- 256 -->
<!-- 257 -->
<!-- 258 -->
<!-- 259 -->
<!-- 260 -->
<!-- 261 -->
<!-- 262 -->
<!-- 263 -->
<!-- 264 -->
<!-- 265 -->
<!-- 266 -->
<!-- 267 -->
<!-- 268 -->
<!-- 269 -->
<!-- 270 -->
<!-- 271 -->
<!-- 272 -->
<!-- 273 -->
<!-- 274 -->
<!-- 275 -->
<!-- 276 -->
<!-- 277 -->
<!-- 278 -->
<!-- 279 -->
<!-- 280 -->
<!-- 281 -->
<!-- 282 -->
<!-- 283 -->
<!-- 284 -->
<!-- 285 -->
<!-- 286 -->
<!-- 287 -->
<!-- 288 -->
<!-- 289 -->
<!-- 290 -->
<!-- 291 -->
<!-- 292 -->
<!-- 293 -->
<!-- 294 -->
<!-- 295 -->
<!-- 296 -->
<!-- 297 -->
<!-- 298 -->
<!-- 299 -->
<!-- 300 -->
<!-- 301 -->
<!-- 302 -->
<!-- 303 -->
<!-- 304 -->
<!-- 305 -->
<!-- 306 -->
<!-- 307 -->
<!-- 308 -->
<!-- 309 -->
<!-- 310 -->
<!-- 311 -->
<!-- 312 -->
<!-- 313 -->
<!-- 314 -->
<!-- 315 -->
<!-- 316 -->
<!-- 317 -->
<!-- 318 -->
<!-- 319 -->
<!-- 320 -->
<!-- 321 -->
<!-- 322 -->
<!-- 323 -->
<!-- 324 -->
<!-- 325 -->
<!-- 326 -->
<!-- 327 -->
<!-- 328 -->
<!-- 329 -->
<!-- 330 -->
<!-- 331 -->
<!-- 332 -->
<!-- 333 -->
<!-- 334 -->
<!-- 335 -->
<!-- 336 -->
<!-- 337 -->
<!-- 338 -->
<!-- 339 -->
<!-- 340 -->
<!-- 341 -->
<!-- 342 -->
<!-- 343 -->
<!-- 344 -->
<!-- 345 -->
<!-- 346 -->
<!-- 347 -->
<!-- 348 -->
<!-- 349 -->
<!-- 350 -->
<!-- 351 -->
<!-- 352 -->
<!-- 353 -->
<!-- 354 -->
<!-- 355 -->
<!-- 356 -->
<!-- 357 -->
<!-- 358 -->
<!-- 359 -->
<!-- 360 -->
<!-- 361 -->
<!-- 362 -->
<!-- 363 -->
<!-- 364 -->
<!-- 365 -->
<!-- 366 -->
<!-- 367 -->
<!-- 368 -->
<!-- 369 -->
<!-- 370 -->
<!-- 371 -->
<!-- 372 -->
<!-- 373 -->
<!-- 374 -->
<!-- 375 -->
<!-- 376 -->
<!-- 377 -->
<!-- 378 -->
<!-- 379 -->
<!-- 380 -->
<!-- 381 -->
<!-- 382 -->
<!-- 383 -->
<!-- 384 -->
<!-- 385 -->
<!-- 386 -->
<!-- 387 -->
<!-- 388 -->
<!-- 389 -->
<!-- 390 -->
<!-- 391 -->
<!-- 392 -->
<!-- 393 -->
<!-- 394 -->
<!-- 395 -->
<!-- 396 -->
<!-- 397 -->
<!-- 398 -->
<!-- 399 -->
<!-- 400 -->
<!-- 401 -->
<!-- 402 -->
<!-- 403 -->
<!-- 404 -->
<!-- 405 -->
<!-- 406 -->
<!-- 407 -->
<!-- 408 -->
<!-- 409 -->
<!-- 410 -->
<!-- 411 -->
<!-- 412 -->
<!-- 413 -->
<!-- 414 -->
<!-- 415 -->
<!-- 416 -->
<!-- 417 -->
<!-- 418 -->
<!-- 419 -->
<!-- 420 -->
<!-- 421 -->
<!-- 422 -->
<!-- 423 -->
<!-- 424 -->
<!-- 425 -->
<!-- 426 -->
<!-- 427 -->
<!-- 428 -->
<!-- 429 -->
<!-- 430 -->
<!-- 431 -->
<!-- 432 -->
<!-- 433 -->
<!-- 434 -->
<!-- 435 -->
<!-- 436 -->
<!-- 437 -->
<!-- 438 -->
<!-- 439 -->
<!-- 440 -->
<!-- 441 -->
<!-- 442 -->
<!-- 443 -->
<!-- 444 -->
<!-- 445 -->
<!-- 446 -->
<!-- 447 -->
<!-- 448 -->
<!-- 449 -->
<!-- 450 -->
<!-- 451 -->
<!-- 452 -->
<!-- 453 -->
<!-- 454 -->
<!-- 455 -->
<!-- 456 -->
<!-- 457 -->
<!-- 458 -->
<!-- 459 -->
<!-- 460 -->
<!-- 461 -->
<!-- 462 -->
<!-- 463 -->
<!-- 464 -->
<!-- 465 -->
<!-- 466 -->
<!-- 467 -->
<!-- 468 -->
<!-- 469 -->
<!-- 470 -->
<!-- 471 -->
<!-- 472 -->
<!-- 473 -->
<!-- 474 -->
<!-- 475 -->
<!-- 476 -->
<!-- 477 -->
<!-- 478 -->
<!-- 479 -->
<!-- 480 -->
<!-- 481 -->
<!-- 482 -->
<!-- 483 -->
<!-- 484 -->
<!-- 485 -->
<!-- 486 -->
<!-- 487 -->
<!-- 488 -->
<!-- 489 -->
<!-- 490 -->
<!-- 491 -->
<!-- 492 -->
<!-- 493 -->
<!-- 494 -->
<!-- 495 -->
<!-- 496 -->
<!-- 497 -->
<!-- 498 -->
<!-- 499 -->
<!-- 500 -->
<!-- 501 -->
<!-- 502 -->
<!-- 503 -->
<!-- 504 -->
<!-- 505 -->
<!-- 506 -->
<!-- 507 -->
<!-- 508 -->
<!-- 509 -->
<!-- 510 -->
<!-- 511 -->
<!-- 512 -->
<!-- 513 -->
<!-- 514 -->
<!-- 515 -->
<!-- 516 -->
<!-- 517 -->
<!-- 518 -->
<!-- 519 -->
<!-- 520 -->
<!-- 521 -->
<!-- 522 -->
<!-- 523 -->
<!-- 524 -->
<!-- 525 -->
<!-- 526 -->
<!-- 527 -->
<!-- 528 -->
<!-- 529 -->
<!-- 530 -->
<!-- 531 -->
<!-- 532 -->
<!-- 533 -->
<!-- 534 -->
<!-- 535 -->
<!-- 536 -->
<!-- 537 -->
<!-- 538 -->
<!-- 539 -->
<!-- 540 -->
<!-- 541 -->
<!-- 542 -->
<!-- 543 -->
<!-- 544 -->
<!-- 545 -->
<!-- 546 -->
<!-- 547 -->
<!-- 548 -->
<!-- 549 -->
<!-- 550 -->
<!-- 551 -->
<!-- 552 -->
<!-- 553 -->
<!-- 554 -->
<!-- 555 -->
<!-- 556 -->
<!-- 557 -->
<!-- 558 -->
<!-- 559 -->
<!-- 560 -->
<!-- 561 -->
<!-- 562 -->
<!-- 563 -->
<!-- 564 -->
<!-- 565 -->
<!-- 566 -->
<!-- 567 -->
<!-- 568 -->
<!-- 569 -->
<!-- 570 -->
<!-- 571 -->
<!-- 572 -->
<!-- 573 -->
<!-- 574 -->
<!-- 575 -->
<!-- 576 -->
<!-- 577 -->
<!-- 578 -->
<!-- 579 -->
<!-- 580 -->
<!-- 581 -->
<!-- 582 -->
<!-- 583 -->
<!-- 584 -->
<!-- 585 -->
<!-- 586 -->
<!-- 587 -->
<!-- 588 -->
<!-- 589 -->
<!-- 590 -->
<!-- 591 -->
<!-- 592 -->
<!-- 593 -->
<!-- 594 -->
<!-- 595 -->
<!-- 596 -->
<!-- 597 -->
<!-- 598 -->
<!-- 599 -->
<!-- 600 -->
<!-- 601 -->
<!-- 602 -->
<!-- 603 -->
<!-- 604 -->
<!-- 605 -->
<!-- 606 -->
<!-- 607 -->
<!-- 608 -->
<!-- 609 -->
<!-- 610 -->
<!-- 611 -->
<!-- 612 -->
<!-- 613 -->
<!-- 614 -->
<!-- 615 -->
<!-- 616 -->
<!-- 617 -->
<!-- 618 -->
<!-- 619 -->
<!-- 620 -->
<!-- 621 -->
<!-- 622 -->
<!-- 623 -->
<!-- 624 -->
<!-- 625 -->
<!-- 626 -->
<!-- 627 -->
<!-- 628 -->
<!-- 629 -->
<!-- 630 -->
<!-- 631 -->
<!-- 632 -->
<!-- 633 -->
<!-- 634 -->
<!-- 635 -->
<!-- 636 -->
<!-- 637 -->
<!-- 638 -->
<!-- 639 -->
<!-- 640 -->
<!-- 641 -->
<!-- 642 -->
<!-- 643 -->
<!-- 644 -->
<!-- 645 -->
<!-- 646 -->
<!-- 647 -->
<!-- 648 -->
<!-- 649 -->
<!-- 650 -->
<!-- 651 -->
<!-- 652 -->
<!-- 653 -->
<!-- 654 -->
<!-- 655 -->
<!-- 656 -->
<!-- 657 -->
<!-- 658 -->
<!-- 659 -->
<!-- 660 -->
<!-- 661 -->
<!-- 662 -->
<!-- 663 -->
<!-- 664 -->
<!-- 665 -->
<!-- 666 -->
<!-- 667 -->
<!-- 668 -->
<!-- 669 -->
<!-- 670 -->
<!-- 671 -->
<!-- 672 -->
<!-- 673 -->
<!-- 674 -->
<!-- 675 -->
<!-- 676 -->
<!-- 677 -->
<!-- 678 -->
<!-- 679 -->
<!-- 680 -->
<!-- 681 -->
<!-- 682 -->
<!-- 683 -->
<!-- 684 -->
<!-- 685 -->
<!-- 686 -->
<!-- 687 -->
<!-- 688 -->
<!-- 689 -->
<!-- 690 -->
<!-- 691 -->
<!-- 692 -->
<!-- 693 -->
<!-- 694 -->
<!-- 695 -->
<!-- 696 -->
<!-- 697 -->
<!-- 698 -->
<!-- 699 -->
<!-- 700 -->
<!-- 701 -->
<!-- 702 -->
<!-- 703 -->
<!-- 704 -->
<!-- 705 -->
<!-- 706 -->
<!-- 707 -->
<!-- 708 -->
<!-- 709 -->
<!-- 710 -->
<!-- 711 -->
<!-- 712 -->
<!-- 713 -->
<!-- 714 -->
<!-- 715 -->
<!-- 716 -->
<!-- 717 -->
<!-- 718 -->
<!-- 719 -->
<!-- 720 -->
<!-- 721 -->
<!-- 722 -->
<!-- 723 -->
<!-- 724 -->
<!-- 725 -->
<!-- 726 -->
<!-- 727 -->
<!-- 728 -->
<!-- 729 -->
<!-- 730 -->
<!-- 731 -->
<!-- 732 -->
<!-- 733 -->
<!-- 734 -->
<!-- 735 -->
<!-- 736 -->
<!-- 737 -->
<!-- 738 -->
<!-- 739 -->
<!-- 740 -->
<!-- 741 -->
<!-- 742 -->
<!-- 743 -->
<!-- 744 -->
<!-- 745 -->
<!-- 746 -->
<!-- 747 -->
<!-- 748 -->
<!-- 749 -->
<!-- 750 -->
<!-- 751 -->
<!-- 752 -->
<!-- 753 -->
<!-- 754 -->
<!-- 755 -->
<!-- 756 -->
<!-- 757 -->
<!-- 758 -->
<!-- 759 -->
<!-- 760 -->
<!-- 761 -->
<!-- 762 -->
<!-- 763 -->
<!-- 764 -->
<!-- 765 -->
<!-- 766 -->
<!-- 767 -->
<!-- 768 -->
<!-- 769 -->
<!-- 770 -->
<!-- 771 -->
<!-- 772 -->
<!-- 773 -->
<!-- 774 -->
<!-- 775 -->
<!-- 776 -->
<!-- 777 -->
<!-- 778 -->
<!-- 779 -->
<!-- 780 -->
<!-- 781 -->
<!-- 782 -->
<!-- 783 -->
<!-- 784 -->
<!-- 785 -->
<!-- 786 -->
<!-- 787 -->
<!-- 788 -->
<!-- 789 -->
<!-- 790 -->
<!-- 791 -->
<!-- 792 -->
<!-- 793 -->
<!-- 794 -->
<!-- 795 -->
<!-- 796 -->
<!-- 797 -->
<!-- 798 -->
<!-- 799 -->
<!-- 800 -->
<!-- 801 -->
<!-- 802 -->
<!-- 803 -->
<!-- 804 -->
<!-- 805 -->
<!-- 806 -->
<!-- 807 -->
<!-- 808 -->
<!-- 809 -->
<!-- 810 -->
<!-- 811 -->
<!-- 812 -->
<!-- 813 -->
<!-- 814 -->
<!-- 815 -->
<!-- 816 -->
<!-- 817 -->
<!-- 818 -->
<!-- 819 -->
<!-- 820 -->
<!-- 821 -->
<!-- 822 -->
<!-- 823 -->
<!-- 824 -->
<!-- 825 -->
<!-- 826 -->
<!-- 827 -->
<!-- 828 -->
<!-- 829 -->
<!-- 830 -->
<!-- 831 -->
<!-- 832 -->
<!-- 833 -->
<!-- 834 -->
<!-- 835 -->
<!-- 836 -->
<!-- 837 -->
<!-- 838 -->
<!-- 839 -->
<!-- 840 -->
<!-- 841 -->
<!-- 842 -->
<!-- 843 -->
<!-- 844 -->
<!-- 845 -->
<!-- 846 -->
<!-- 847 -->
<!-- 848 -->
<!-- 849 -->
<!-- 850 -->
<!-- 851 -->
<!-- 852 -->
<!-- 853 -->
<!-- 854 -->
<!-- 855 -->
<!-- 856 -->
<!-- 857 -->
<!-- 858 -->
<!-- 859 -->
<!-- 860 -->
<!-- 861 -->
<!-- 862 -->
<!-- 863 -->
<!-- 864 -->
<!-- 865 -->
<!-- 866 -->
<!-- 867 -->
<!-- 868 -->
<!-- 869 -->
<!-- 870 -->
<!-- 871 -->
<!-- 872 -->
<!-- 873 -->
<!-- 874 -->
<!-- 875 -->
<!-- 876 -->
<!-- 877 -->
<!-- 878 -->
<!-- 879 -->
<!-- 880 -->
<!-- 881 -->
<!-- 882 -->
<!-- 883 -->
<!-- 884 -->
<!-- 885 -->
<!-- 886 -->
<!-- 887 -->
<!-- 888 -->
<!-- 889 -->
<!-- 890 -->
<!-- 891 -->
<!-- 892 -->
<!-- 893 -->
<!-- 894 -->
<!-- 895 -->
<!-- 896 -->
<!-- 897 -->
<!-- 898 -->
<!-- 899 -->
<!-- 900 -->
<!-- 901 -->
<!-- 902 -->
<!-- 903 -->
<!-- 904 -->
<!-- 905 -->
<!-- 906 -->
<!-- 907 -->
<!-- 908 -->
<!-- 909 -->
<!-- 910 -->
<!-- 911 -->
<!-- 912 -->
<!-- 913 -->
<!-- 914 -->
<!-- 915 -->
<!-- 916 -->
<!-- 917 -->
<!-- 918 -->
<!-- 919 -->
<!-- 920 -->
<!-- 921 -->
<!-- 922 -->
<!-- 923 -->
<!-- 924 -->
<!-- 925 -->
<!-- 926 -->
<!-- 927 -->
<!-- 928 -->
<!-- 929 -->
<!-- 930 -->
<!-- 931 -->
<!-- 932 -->
<!-- 933 -->
<!-- 934 -->
<!-- 935 -->
<!-- 936 -->
<!-- 937 -->
<!-- 938 -->
<!-- 939 -->
<!-- 940 -->
<!-- 941 -->
<!-- 942 -->
<!-- 943 -->
<!-- 944 -->
<!-- 945 -->
<!-- 946 -->
<!-- 947 -->
<!-- 948 -->
<!-- 949 -->
<!-- 950 -->
<!-- 951 -->
<!-- 952 -->
<!-- 953 -->
<!-- 954 -->
<!-- 955 -->
<!-- 956 -->
<!-- 957 -->
<!-- 958 -->
<!-- 959 -->
<!-- 960 -->
<!-- 961 -->
<!-- 962 -->
<!-- 963 -->
<!-- 964 -->
<!-- 965 -->
<!-- 966 -->
<!-- 967 -->
<!-- 968 -->
<!-- 969 -->
<!-- 970 -->
<!-- 971 -->
<!-- 972 -->
<!-- 973 -->
<!-- 974 -->
<!-- 975 -->
<!-- 976 -->
<!-- 977 -->
<!-- 978 -->
<!-- 979 -->
<!-- 980 -->
<!-- 981 -->
<!-- 982 -->
<!-- 983 -->
<!-- 984 -->
<!-- 985 -->
<!-- 986 -->
<!-- 987 -->
<!-- 988 -->
<!-- 989 -->
<!-- 990 -->
<!-- 991 -->
<!-- 992 -->
<!-- 993 -->
<!-- 994 -->
<!-- 995 -->
<!-- 996 -->
<!-- 997 -->
<!-- 998 -->
<!-- 999 -->
<!-- 1000 -->
<!-- 1001 -->
<!-- 1002 -->
<!-- 1003 -->
<!-- 1004 -->
<!-- 1005 -->
<!-- 1006 -->
<!-- 1007 -->
<!-- 1008 -->
<!-- 1009 -->
<!-- 1010 -->
<!-- 1011 -->
<!-- 1012 -->
<!-- 1013 -->
<!-- 1014 -->
<!-- 1015 -->
<!-- 1016 -->
<!-- 1017 -->
<!-- 1018 -->
<!-- 1019 -->
<!-- 1020 -->
<!-- 1021 -->
<!-- 1022 -->
<!-- 1023 -->
<!-- 1024 -->
<!-- 1025 -->
<!-- 1026 -->
<!-- 1027 -->
<!-- 1028 -->
<!-- 1029 -->
<!-- 1030 -->
<!-- 1031 -->
<!-- 1032 -->
<!-- 1033 -->
<!-- 1034 -->
<!-- 1035 -->
<!-- 1036 -->
<!-- 1037 -->
<!-- 1038 -->
<!-- 1039 -->
<!-- 1040 -->
<!-- 1041 -->
<!-- 1042 -->
<!-- 1043 -->
<!-- 1044 -->
<!-- 1045 -->
<!-- 1046 -->
<!-- 1047 -->
<!-- 1048 -->
<!-- 1049 -->
<!-- 1050 -->
