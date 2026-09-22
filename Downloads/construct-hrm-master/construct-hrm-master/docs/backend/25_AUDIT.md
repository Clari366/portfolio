# 25. Audit Engine Specification

## 1. Architecture Overview

The Audit Engine is a foundational pillar of the Construction Workforce HRM SaaS. Given the strict compliance landscape (e.g., DPDP Act, labour laws) and the high stakes of payroll and attendance modifications, the system requires a robust, append-only, and immutable audit log. This log captures every significant mutation in the system, providing a verifiable trail for security investigations, compliance audits, and debugging.

### Core Principles
- **Immutable & Append-Only:** Audit records, once written, cannot be updated or deleted by any application-level process.
- **Context-Aware:** Every audit log must capture the tenant context (`organization_id`) securely derived from the authenticated session (never blindly trusting client input).
- **Comprehensive Coverage:** Both user-initiated actions and system-level daemon processes (e.g., auto-checkout, payroll calculation) must be logged.
- **Data Minimization & Redaction:** Sensitive fields (passwords, biometrics, bank accounts) must be redacted before persisting to the log to prevent data leaks.

### Architectural Flow

The Audit Engine integrates seamlessly into the NestJS and Prisma ecosystem using a dual-layered approach:

1. **Application Layer (Decorators & Interceptors):** Captures user intent, HTTP context (IP, User-Agent), and explicitly defined actions via decorators like `@AuditLog()`.
2. **Data Layer (Prisma Middleware/Extensions):** Hooks into the Prisma ORM to automatically capture the physical state changes (`old_values`, `new_values`) in a generic, reliable way, regardless of the API endpoint.

```mermaid
flowchart TD
    Client[Client App / Device] --> API[NestJS Controller]
    API --> Interceptor[Audit Interceptor]
    Interceptor --> Decorator[Extract @AuditLog Metadata]
    Interceptor --> Context[Extract IP, UserAgent, Actor]
    API --> Service[Domain Service]
    Service --> Prisma[Prisma Client]
    
    subgraph Data Access Layer
        Prisma --> Middleware[Audit Middleware]
        Middleware --> Diff[Compute Before/After Diff]
        Middleware --> Redact[Apply Redaction Rules]
    end
    
    Middleware --> DB[(PostgreSQL)]
    DB --> Partition[Monthly Partitioned Audit Table]
    
    Partition -- Archival Job --> S3[S3 Cold Storage (Parquet)]
```

---

## 2. Data Model

The audit trail is stored in a dedicated `audit_logs` table. To support multi-tenancy and efficient querying, it is strongly typed and heavily indexed.

### `AuditLog` Table Schema

| Column Name | Type | Constraints | Description |
|---|---|---|---|
| `id` | `UUID` | Primary Key, Default: `uuid_generate_v4()` | Unique identifier for the audit record. |
| `organization_id` | `UUID` | Nullable, Index | Tenant context. Nullable strictly for system-wide administrative actions (e.g., Super Admin managing tenants). Always populated for tenant actions. |
| `actor_type` | `VARCHAR(50)` | Not Null | Indicates the type of actor. Enum: `USER`, `SYSTEM`, `INTEGRATION`. |
| `actor_id` | `UUID` | Nullable, Index | The ID of the User, Integration, or System process that performed the action. Null if anonymous or system-level without a specific identity. |
| `ip_address` | `VARCHAR(45)` | Nullable | IP address of the requester (supports IPv4 and IPv6). |
| `user_agent` | `TEXT` | Nullable | Client user agent string. |
| `action` | `VARCHAR(100)` | Not Null, Index | The specific action performed. Format: `ENTITY_ACTION` (e.g., `EMPLOYEE_CREATE`, `PAYROLL_LOCK`). |
| `entity_type` | `VARCHAR(100)` | Not Null, Index | The logical entity or table name affected (e.g., `employees`, `attendance_sessions`). |
| `entity_id` | `VARCHAR(100)` | Not Null, Index | The unique identifier of the affected record. `VARCHAR` is used to accommodate both UUIDs and composite keys if serialized. |
| `old_values` | `JSONB` | Nullable | The state of the record *before* the mutation. |
| `new_values` | `JSONB` | Nullable | The state of the record *after* the mutation. |
| `reason` | `TEXT` | Nullable | Business justification provided by the user (crucial for things like attendance corrections). |
| `metadata` | `JSONB` | Nullable | Additional context (e.g., session ID, correlation ID for tracing distributed transactions). |
| `created_at` | `TIMESTAMPTZ` | Not Null, Default: `NOW()`, Index | Immutable timestamp of the event. Used as the partition key. |

### Indexing Strategy
- `idx_audit_logs_org_created` (`organization_id`, `created_at` DESC)
- `idx_audit_logs_entity` (`entity_type`, `entity_id`)
- `idx_audit_logs_actor` (`actor_id`)
- `idx_audit_logs_action` (`action`)

---

## 3. Event Catalog

The system requires an exhaustive list of auditable actions. This ensures consistency and enables alerting on specific high-risk events. The format must strictly follow `ENTITY_ACTION`.

### 3.1 Authentication & Security
- `LOGIN`: User successfully authenticates.
- `LOGOUT`: User explicitly logs out.
- `FAILED_LOGIN`: Unsuccessful login attempt (useful for brute-force detection).
- `PASSWORD_RESET`: Password reset requested or completed.
- `MFA_SETUP`: MFA enabled or modified.
- `ROLE_ASSIGN`: A role is assigned to a user (High Risk).
- `PERMISSION_OVERRIDE`: A specific permission is overridden for a user.
- `DEVICE_BLOCK`: A mobile device is blocked from checking in.

### 3.2 People & Onboarding
- `EMPLOYEE_CREATE`: New employee record created.
- `EMPLOYEE_UPDATE`: Employee details updated.
- `EMPLOYEE_ARCHIVE`: Employee deactivated/archived.
- `DOC_VERIFY`: An uploaded compliance document is manually verified or rejected.

### 3.3 Attendance & Exceptions
- `SESSION_CORRECT`: A past attendance session is manually corrected (requires `reason`).
- `EVENT_INVALIDATE`: An attendance event (e.g., GPS ping) is marked invalid.
- `ATTENDANCE_OVERRIDE`: Manual insertion of an attendance record bypassing standard checks.

### 3.4 Workflows & Approvals
- `PERMISSION_APPROVE`: An exception permission (e.g., Late, Overtime) is approved.
- `PERMISSION_REJECT`: An exception permission is rejected.
- `LEAVE_APPROVE`: A leave request is approved.
- `LEAVE_REJECT`: A leave request is rejected.

### 3.5 Payroll & Financials (High Sensitivity)
- `PAYROLL_CALCULATE`: Draft payroll generated.
- `PAYROLL_VALIDATE`: Payroll validation rules run.
- `PAYROLL_APPROVE`: Payroll approved by manager.
- `PAYROLL_PROCESS`: Payroll marked as processed/paid.
- `PAYROLL_LOCK`: Payroll period is locked, preventing further edits.
- `SALARY_UPDATE`: An employee's base salary or structure is modified.

### 3.6 Compliance & Policies
- `RULE_OVERRIDE`: A standard compliance rule is explicitly overridden for a site.
- `RULE_VERSION_CREATE`: A new effective-dated version of a compliance rule is published.
- `POLICY_UPDATE`: Attendance or Leave policy modified.

### 3.7 Biometrics
- `FACE_ENROLL`: Employee face enrolled.
- `FACE_REENROLL`: Employee face updated.
- `FACE_DISABLE`: Face attendance disabled for an employee.
- `FACE_REVOKE`: Biometric template hard-deleted due to privacy request.

---

## 4. Implementation Pattern (NestJS + Prisma)

### 4.1 NestJS Decorator

We use a custom decorator to annotate controller routes. This signals the interceptor that an action should be audited.

```typescript
import { SetMetadata } from '@nestjs/common';

export const AUDIT_LOG_KEY = 'audit_log';
export const AuditLogAction = (action: string) => SetMetadata(AUDIT_LOG_KEY, action);
```

**Usage in a Controller:**

```typescript
@Post('correct-session')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions('attendance.correct')
@AuditLogAction('SESSION_CORRECT') // <-- Triggers audit logging
async correctSession(@Body() dto: CorrectSessionDto, @Req() req: Request) {
  return this.attendanceService.correctSession(dto, req.user);
}
```

### 4.2 Prisma Middleware / Extension

While the decorator captures the HTTP intent, the actual database diffs (`old_values`, `new_values`) are captured via a Prisma Client Extension (which replaces Prisma Middlewares in newer Prisma versions). 

This extension hooks into `update`, `delete`, and `create` operations.

```typescript
import { PrismaClient } from '@prisma/client';
import { AsyncLocalStorage } from 'async_hooks';

export const als = new AsyncLocalStorage<any>();

// List of sensitive fields to redact from logs
const SENSITIVE_FIELDS = ['password', 'password_hash', 'salt', 'pin', 'bank_account_number', 'face_template_data'];

function redactSensitiveData(data: any): any {
  if (!data) return data;
  const redacted = { ...data };
  for (const key of Object.keys(redacted)) {
    if (SENSITIVE_FIELDS.includes(key)) {
      redacted[key] = '[REDACTED]';
    } else if (typeof redacted[key] === 'object' && redacted[key] !== null) {
      redacted[key] = redactSensitiveData(redacted[key]);
    }
  }
  return redacted;
}

export function auditExtension() {
  return Prisma.defineExtension({
    name: 'AuditExtension',
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          const context = als.getStore(); // Retrieve user and request context
          const isMutating = ['create', 'update', 'delete', 'upsert'].includes(operation);
          
          if (!isMutating || model === 'AuditLog') {
            return query(args); // Skip read operations and audit log itself
          }

          let oldValues = null;
          let newValues = null;
          let entityId = null;

          // For updates and deletes, fetch the old record first
          if (operation === 'update' || operation === 'delete') {
            // Prisma doesn't give us the old record in the extension directly, we must fetch it.
            // WARNING: This adds a read query per mutation. Optimize for bulk ops.
            const uniqueArgs = args.where;
            if (uniqueArgs) {
              const prisma = new PrismaClient(); // use existing instance in reality
              oldValues = await prisma[model as string].findUnique({ where: uniqueArgs });
              entityId = oldValues?.id;
            }
          }

          // Execute the actual query
          const result = await query(args);

          if (operation === 'create' || operation === 'update' || operation === 'upsert') {
            newValues = result;
            entityId = result?.id;
          }

          // Determine action name if not provided by Context
          const action = context?.action || `${model.toUpperCase()}_${operation.toUpperCase()}`;

          // Write to Audit Log
          if (context && entityId) {
            const prisma = new PrismaClient();
            await prisma.auditLog.create({
              data: {
                organization_id: context.organization_id,
                actor_type: context.actor_type || 'USER',
                actor_id: context.user_id,
                ip_address: context.ip_address,
                user_agent: context.user_agent,
                action: action,
                entity_type: model,
                entity_id: String(entityId),
                old_values: oldValues ? redactSensitiveData(oldValues) : null,
                new_values: newValues ? redactSensitiveData(newValues) : null,
                reason: context.reason || args.data?.audit_reason || null,
              }
            });
          }

          return result;
        }
      }
    }
  });
}
```

### 4.3 AsyncLocalStorage (ALS)

To pass HTTP request context (IP, User ID, User-Agent, explicitly declared action via Decorator) down to the database layer without manually drilling it through every service method, we use Node.js `AsyncLocalStorage`. A global interceptor initializes the context at the start of the request.

---

## 5. Retention and Storage

Audit logs grow at a staggering rate, especially in a system processing continuous attendance events (GPS pings, check-ins) and running background payroll calculations. 

### 5.1 PostgreSQL Table Partitioning

To manage database size and ensure query performance remains stable over time, the `audit_logs` table must be partitioned by the `created_at` timestamp. Monthly partitions are recommended.

**SQL Migration Script:**

```sql
-- Main Table (Partitioned)
CREATE TABLE audit_logs (
    id UUID NOT NULL,
    organization_id UUID,
    actor_type VARCHAR(50) NOT NULL,
    actor_id UUID,
    ip_address VARCHAR(45),
    user_agent TEXT,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id VARCHAR(100) NOT NULL,
    old_values JSONB,
    new_values JSONB,
    reason TEXT,
    metadata JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (id, created_at) -- Partition key must be part of PK
) PARTITION BY RANGE (created_at);

-- Create partitions for the current and next month dynamically (usually managed by a cron job)
CREATE TABLE audit_logs_2026_09 PARTITION OF audit_logs 
    FOR VALUES FROM ('2026-09-01 00:00:00Z') TO ('2026-10-01 00:00:00Z');

CREATE TABLE audit_logs_2026_10 PARTITION OF audit_logs 
    FOR VALUES FROM ('2026-10-01 00:00:00Z') TO ('2026-11-01 00:00:00Z');
```

### 5.2 Archival and Cold Storage Strategy

Labour compliance and DPDP regulations mandate that records must be kept for years, but keeping them in the hot transactional PostgreSQL database is cost-prohibitive.

**Retention Policy:**
1. **Hot Database (PostgreSQL):** Retain audit partitions for exactly **1 Year**. This handles 99% of operational queries and immediate compliance checks.
2. **Cold Storage (S3-Compatible):** Partitions older than 1 year are archived and then dropped from the hot database.

**Archival Process (Background Cron Job):**
1. At the beginning of every month, a background worker (BullMQ) identifies the partition that is exactly 12 months old.
2. It executes a `COPY` command or uses a script to export the partition data into **Parquet** or **CSV** format.
3. The file is uploaded to an S3 bucket under `s3://company-audit-logs/org_id=.../year=.../month=.../`.
4. Once verification of the S3 upload is complete, the partition is safely dropped from PostgreSQL: `DROP TABLE audit_logs_YYYY_MM;`.

If a historical audit report is requested for data > 1 year old, the system can utilize Amazon Athena (or equivalent) to query the Parquet files directly, or trigger an asynchronous job to reconstruct the data for the client.

---

## 6. Querying API

The audit log is heavily restricted. Only users with the `audit.read` permission (typically SUPER_ADMIN, OWNER, or designated COMPLIANCE_OFFICER roles) can access it. 

### 6.1 Endpoints

**`GET /api/v1/audit`**

Retrieves a paginated list of audit events. It is strictly scoped to the caller's `organization_id` (enforced by RLS and API context).

**Query Parameters:**
- `page`, `limit` (standard pagination)
- `startDate`, `endDate` (ISO8601 strings)
- `actorId` (Filter by who performed the action)
- `action` (Filter by specific event, e.g., `PAYROLL_APPROVE`)
- `entityType`, `entityId` (Filter to trace the lifecycle of a specific record)

**Response Payload Structure:**
```json
{
  "data": [
    {
      "id": "a1b2c3d4-...",
      "actor": {
        "id": "u-123",
        "name": "Jane Doe",
        "type": "USER"
      },
      "action": "SESSION_CORRECT",
      "entity_type": "attendance_sessions",
      "entity_id": "sess-999",
      "old_values": { "status": "LATE" },
      "new_values": { "status": "PRESENT" },
      "reason": "System issue logged worker in late.",
      "ip_address": "192.168.1.55",
      "timestamp": "2026-09-21T08:31:00Z"
    }
  ],
  "meta": {
    "total": 1450,
    "page": 1,
    "last_page": 29
  }
}
```

### 6.2 Export Capabilities

Because audit investigations often require offline analysis or submission to statutory bodies, the system provides an asynchronous export feature.

**`POST /api/v1/audit/export`**
Accepts the same filter criteria as the GET endpoint but queues a background job (BullMQ). The job generates a secure CSV or PDF report and notifies the user (via the generic Notification Engine) with a presigned S3 download link when ready.

---

## 7. Security & Tamper Resistance Considerations

- **Database Constraints:** Application database users should *not* have `UPDATE` or `DELETE` permissions on the `audit_logs` table. Only `INSERT` and `SELECT` should be granted.
- **WORM Storage:** For highly regulated deployments, the S3 buckets storing cold logs should have Object Lock (Write Once Read Many) enabled to prevent modification even by infrastructure admins.
- **Cryptographic Hashing (V3 Optional):** To prove mathematical immutability, each row can include a `hash` column that hashes the previous row's hash + the current row's data (similar to a simple blockchain). This is generally overkill for standard HRM but required for certain enterprise compliance profiles. 
