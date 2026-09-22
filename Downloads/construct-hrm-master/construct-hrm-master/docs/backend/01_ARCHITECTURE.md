# 01. System Architecture

This is the foundational system architecture document for the Construction Workforce HRM backend. It defines the structural principles, technology stack, modular boundaries, cross-cutting concerns, and infrastructure design.

> **Target Audience:** Backend Developers, DevOps Engineers, and System Architects.
> **Prerequisites:** Please read `01_PRODUCT_VISION.md`, `05_MODULE_CATALOG.md`, `06_DOMAIN_MODEL.md`, `49_ARCHITECTURE_DECISIONS.md` (ADR-004, ADR-005, ADR-006), and `BACKEND_PLAN.md` for context.

---

## 1. System Overview

The system is designed as a **Modular Monolith**. It runs as a single deployable application unit but is strictly partitioned internally into well-defined domain modules.

### 1.1 Why a Modular Monolith?

Per ADR-004, we explicitly reject a microservices architecture for V1.
- **Cognitive Load:** MSME SaaS products have complex domain interdependencies (Attendance affects Payroll, Payroll affects Costing). A monolith keeps these interactions strongly typed and refactorable.
- **Operational Cost:** Running 35 separate microservices with their own databases is cost-prohibitive and operationally heavy for this scale.
- **Evolution:** Boundaries are enforced logically (TypeScript modules, NestJS injection boundaries). If a module (e.g., Face Verification or Payroll Computation) needs independent scaling later, it can be cleanly extracted.

### 1.2 Core Domain Chain

The architecture serves this central, unbreakable chain (`06_DOMAIN_MODEL.md`):

```mermaid
flowchart LR
    EMP[Employee / Worker] --> WA[Work Assignment]
    WA --> PRJ[Project]
    PRJ --> SITE[Site]
    SITE --> ZONE[Zone]
    WA --> SUP[Supervisor]
    WA --> ROS[Roster]
    ROS --> SHF[Shift]
    SHF --> ATT[Attendance]
    ATT --> EXC[Exception]
    EXC --> PERM[Permission]
    PERM --> PAY[Payroll]
    PAY --> COST[Project Labour Cost]
```

This chain drives how entities are queried and how modules interact.

---

## 2. Technology Stack

| Component | Technology | Target Version | Rationale |
|---|---|---|---|
| **Runtime** | Node.js | v20 LTS | Mature, vast ecosystem, excellent TypeScript support. |
| **Language** | TypeScript | v5.x | Strict typing is non-negotiable for complex domains like Payroll. |
| **Framework** | NestJS | v10.x | Enforces module boundaries, Dependency Injection, and consistent patterns (Guards, Interceptors). |
| **Database** | PostgreSQL | v16.x | Relational integrity, ACID compliance, and native Row-Level Security (RLS) support for multi-tenancy. |
| **ORM** | Prisma | v5.x | Type-safe queries, excellent migration system, easy integration with NestJS. |
| **Caching/Queues** | Redis | v7.x | Required for BullMQ background jobs, rate limiting, and session caching. |
| **Background Jobs** | BullMQ | v4.x | Robust queue system for Node.js using Redis, essential for asynchronous payroll and report generation. |
| **Storage** | S3-compatible | (AWS/MinIO) | Object storage for payslips, user photos, and contractor documents. |
| **Web Server** | Nginx | v1.24+ | Reverse proxy, SSL termination, and rate limiting edge. |
| **Containerization**| Docker | 24.x | Consistent dev, staging, and production environments. |

---

## 3. Module Structure

The application is structured into domain folders under `apps/api/src/`. Every domain is encapsulated in its own NestJS Module. Modules expose services for other modules to consume, and controllers for HTTP APIs.

### 3.1 Domain Folder Layout

```text
apps/api/src/
├── core/                   # Framework core, interceptors, base classes, filters
├── prisma/                 # Database schema and migrations
├── infrastructure/         # AWS S3, Redis clients, 3rd party integrations
│
├── auth/                   # Authentication, JWT, Sessions
├── organizations/          # Tenant setup, branches, departments
├── users/                  # RBAC, identity
│
├── employees/              # Master worker records
├── contractors/            # Vendor management
├── onboarding/             # Onboarding template engine
│
├── projects/               # Projects, lifecycle
├── sites/                  # Project sites
├── locations/              # GPS/Geofence definitions
├── zones/                  # Site zones
├── work-assignments/       # Effective-dated assignments
│
├── trades/                 # Trade taxonomy
├── skills/                 # Skill records
├── training/               # V2
├── certifications/         # V2
│
├── shifts/                 # Shift engine, templates
├── rosters/                # Employee schedule instances
│
├── attendance/             # Event-sourced attendance sessions
├── geofence/               # Location validation logic
├── face/                   # Biometric verification provider interface
│
├── leave/                  # Leave policies, balances, requests
├── permissions/            # Exceptions & Workflow approvals
├── overtime/               # OT engine
│
├── salary/                 # Structures, components
├── payroll/                # Payroll runs
├── payslips/               # Generation and distribution
│
├── documents/              # File metadata and expiry
├── assets/                 # V2
├── safety/                 # V2
│
├── approvals/              # Generic approval workflow engine
├── notifications/          # Dispatch engine
│
├── labour-cost/            # Project costing
├── reports/                # Standard exports
├── analytics/              # Dashboards
│
├── compliance/             # Versioned statutory rule engine
├── audit/                  # Immutable action log
├── billing/                # Subscription logic
└── ai/                     # V3
```

### 3.2 NestJS Module Encapsulation Rule

A module (e.g., `PayrollModule`) must **never** directly query another module's database tables using Prisma. It must inject the required service (e.g., `AttendanceService`) and call a strongly-typed method.

```typescript
// BAD: Cross-module database coupling
const attendance = await this.prisma.attendanceSession.findMany({...});

// GOOD: Domain service interaction
const attendance = await this.attendanceService.getSessionsForPayroll(employeeId, periodStart, periodEnd);
```

---

## 4. Multi-Tenancy Design

Per ADR-005, the system uses a **Shared Schema with Row-Level Tenant Scoping**.

### 4.1 Principle
1. **Shared Schema:** All organizations live in the same PostgreSQL tables.
2. **Mandatory Column:** Every tenant-owned table MUST have an `organization_id` column.
3. **Session-Driven:** The tenant context is extracted from the authenticated user's JWT session. It is **never** accepted from the client request payload (e.g., `POST { "organization_id": "123" }` is ignored).
4. **Defense in Depth:** Enforced at the application layer (Prisma extension) AND the database layer (PostgreSQL RLS).

### 4.2 Application-Layer Scoping (NestJS + Prisma Context)

We use NestJS `AsyncLocalStorage` (via `ClsModule` or custom implementation) to inject the `organization_id` into a request context.

```typescript
import { AsyncLocalStorage } from 'async_hooks';

export interface RequestContext {
  userId: string;
  organizationId: string;
  roles: string[];
}

export const contextStorage = new AsyncLocalStorage<RequestContext>();
```

**Auth Guard sets the context:**

```typescript
@Injectable()
export class TenantAuthGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const token = this.extractToken(req);
    const payload = await this.jwtService.verify(token);
    
    // Validate membership
    const membership = await this.userService.verifyMembership(payload.userId, payload.organizationId);
    
    req.tenantContext = {
      userId: payload.userId,
      organizationId: payload.organizationId,
      roles: membership.roles,
    };
    
    // Store in async local storage for Prisma to access automatically
    contextStorage.enterWith(req.tenantContext);
    
    return true;
  }
}
```

**Prisma Client Extension for Auto-Filtering:**

```typescript
import { PrismaClient } from '@prisma/client';
import { contextStorage } from './context';

export const getPrismaClient = () => {
  return new PrismaClient().$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          // Check if model has organizationId
          if (['Employee', 'AttendanceSession', 'Project', 'Shift'].includes(model)) {
            const ctx = contextStorage.getStore();
            if (!ctx?.organizationId) {
              throw new Error(`Attempted to query tenant model ${model} without organization context`);
            }
            
            // Auto-inject organizationId into where clause
            if (operation === 'findMany' || operation === 'findFirst' || operation === 'findUnique') {
               args.where = { ...args.where, organizationId: ctx.organizationId };
            }
            if (operation === 'create' || operation === 'createMany') {
               if (Array.isArray(args.data)) {
                  args.data = args.data.map(d => ({ ...d, organizationId: ctx.organizationId }));
               } else {
                  args.data.organizationId = ctx.organizationId;
               }
            }
          }
          return query(args);
        },
      },
    },
  });
};
```

### 4.3 Database-Layer Scoping (PostgreSQL RLS)

As a safety net against developer error (e.g., using a raw query that bypasses Prisma extensions), we configure PostgreSQL RLS.

**Migration snippet:**
```sql
-- 1. Enable RLS on the table
ALTER TABLE "Employee" ENABLE ROW LEVEL SECURITY;

-- 2. Create the policy
CREATE POLICY tenant_isolation_policy ON "Employee"
    FOR ALL
    USING (organization_id = current_setting('app.current_tenant_id')::uuid);

-- 3. The application must set the variable before executing queries
-- SET LOCAL app.current_tenant_id = '123e4567-e89b-12d3-a456-426614174000';
```
*(Note: To integrate this with Prisma, we wrap Prisma queries in an interactive transaction that sets the local config first.)*

---

## 5. Request Lifecycle

The standard path of an HTTP request through the NestJS architecture:

```mermaid
sequenceDiagram
    participant Client
    participant Nginx as Reverse Proxy
    participant AuthGuard as Auth/Tenant Guard
    participant RBACGuard as Permission Guard
    participant Ctrl as Controller
    participant Svc as Domain Service
    participant Repo as Repository (Prisma)
    participant DB as PostgreSQL
    participant Interceptor as Response/Audit Interceptor

    Client->>Nginx: HTTP Request (JWT)
    Nginx->>AuthGuard: Forward Request
    AuthGuard->>AuthGuard: Verify JWT & extract org_id
    AuthGuard->>RBACGuard: Context populated
    RBACGuard->>RBACGuard: Check required permissions vs user roles
    RBACGuard->>Ctrl: Route to handler
    Ctrl->>Ctrl: DTO Validation (class-validator)
    Ctrl->>Svc: Call business logic
    Svc->>Repo: Data access
    Repo->>DB: Execute query (with tenant filter)
    DB-->>Repo: Result
    Repo-->>Svc: Entity
    Svc-->>Ctrl: Domain response
    Ctrl->>Interceptor: Return data
    Interceptor->>Interceptor: Format API Envelope & Log Audit
    Interceptor-->>Nginx: Standardized JSON
    Nginx-->>Client: 200 OK
```

---

## 6. API Envelope Standard

No controller manually constructs the response shape. We use a global `TransformInterceptor` for success responses and a global `ExceptionFilter` for errors.

### 6.1 TypeScript Interfaces

```typescript
// Shared Types
export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: true;
  data: T;
  message?: string;
  meta?: PaginationMeta | Record<string, any>;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;       // e.g., 'AUTH_001'
    message: string;    // Human readable message
    details?: any;      // Validation errors, specific context
    traceId: string;    // For logging correlation
  };
}
```

### 6.2 Success Example (via Interceptor)

```json
{
  "success": true,
  "data": {
    "employeeId": "emp_123",
    "name": "Ravi Kumar",
    "status": "ACTIVE"
  },
  "message": "Employee retrieved successfully"
}
```

### 6.3 Error Example (via Filter)

```json
{
  "success": false,
  "error": {
    "code": "ATT_014",
    "message": "Geofence validation failed. User is outside the site radius.",
    "details": {
      "distanceMeters": 450,
      "allowedRadiusMeters": 100
    },
    "traceId": "req_8f7d6a5b"
  }
}
```

---

## 7. Error Standard

Every error thrown in the system MUST use a specific domain error code. We do not expose generic 500 errors to the client unless it's a true unhandled exception.

### 7.1 Error Code Format
Format: `[MODULE_PREFIX]_[3_DIGIT_CODE]`

### 7.2 Catalog Example

#### Authentication & Authorization (`AUTH`, `RBAC`)
| Code | HTTP Status | Message |
|---|---|---|
| `AUTH_001` | 401 | Invalid credentials or token expired. |
| `AUTH_002` | 401 | MFA required for this action. |
| `RBAC_001` | 403 | Insufficient permissions for resource. |
| `RBAC_002` | 403 | User does not belong to the requested organization. |

#### Employee & HR (`EMP`)
| Code | HTTP Status | Message |
|---|---|---|
| `EMP_001` | 404 | Employee record not found. |
| `EMP_002` | 400 | Employee status does not permit this action (e.g., Inactive). |
| `EMP_003` | 409 | Employee code already exists. |

#### Attendance & Geofence (`ATT`, `GEO`)
| Code | HTTP Status | Message |
|---|---|---|
| `ATT_001` | 409 | Duplicate check-in event detected for shift. |
| `ATT_002` | 400 | Cannot checkout without a prior check-in. |
| `GEO_001` | 400 | GPS coordinates required for this site policy. |
| `GEO_002` | 403 | Geofence validation failed. Distance exceeds radius. |
| `FACE_001` | 401 | Face verification failed or liveness check failed. |
| `FACE_002` | 400 | No face enrollment found for employee. |

#### Leave & Workflow (`LV`, `WF`)
| Code | HTTP Status | Message |
|---|---|---|
| `LV_001` | 400 | Insufficient leave balance. |
| `LV_002` | 400 | Leave request dates overlap with existing request. |
| `WF_001` | 409 | Workflow is locked and cannot be modified. |
| `WF_002` | 403 | Approver is not authorized for this level. |

#### Payroll (`PAY`)
| Code | HTTP Status | Message |
|---|---|---|
| `PAY_001` | 409 | Payroll run is locked for this period. |
| `PAY_002` | 400 | Cannot generate payroll; incomplete attendance records exist. |
| `PAY_003` | 500 | Statutory compliance rule calculation error. |

---

## 8. Cross-Cutting Concerns

### 8.1 Audit Interceptor
Captures every mutating action (POST, PUT, PATCH, DELETE) for flagged routes.
- **Actor:** User ID and Role from Context.
- **Entity:** Extracted from route or returned data.
- **Payload:** `before` state (if applicable) and `after` state.
- **Storage:** Written asynchronously to `audit_logs` table (or external log sink) so it does not block the response.

### 8.2 Effective-Dated Repository Pattern
Entities like `WorkAssignment` or `EmployeeSalary` change over time, but history must be preserved.
- **Rule:** Never `UPDATE` an active row's values.
- **Action:** 
  1. Find current active row (`effective_to` is null or far future).
  2. Set `effective_to` = Today.
  3. `INSERT` new row with `effective_from` = Tomorrow, `effective_to` = null.
- **Pattern:** We abstract this into a base Prisma service class `EffectiveDatedService<T>`.

### 8.3 Background Job Queues (BullMQ)
Synchronous HTTP requests must be fast (< 200ms). Heavy lifting goes to Redis-backed queues.
- **Queues:**
  - `payroll-queue`: Calculates payroll per employee asynchronously. Updates `PayrollRun` status.
  - `notification-queue`: Sends Emails, SMS, Push Notifications.
  - `report-queue`: Generates massive Excel/PDF reports, stores in S3, creates a notification with a download link.
  - `document-queue`: Scans for expiring documents daily at 1 AM.

### 8.4 Rate Limiting
- **Edge:** Nginx handles volumetric DDoS protection (req/ip/sec).
- **Application:** NestJS `ThrottlerModule` applies endpoint-specific limits (e.g., `/auth/login` max 5 requests / 15 mins per IP).

### 8.5 Request Validation
- **DTOs:** All incoming payloads are strictly validated using `class-validator` and `class-transformer` decorators on Data Transfer Objects.
- **Fail Fast:** The global `ValidationPipe` intercepts invalid data, strips unknown properties, and throws a 400 before hitting the controller.

### 8.6 Logging
- **Library:** Pino for low-overhead, structured JSON logging.
- **Correlation:** A unique `traceId` is generated per request in the middleware, injected into ALS context, and attached to all logs and error responses.

### 8.7 Health Checks
- `/health`: Standard NestJS Terminus endpoint checking DB connectivity, Redis ping, and S3 reachability. Used by Kubernetes/Docker orchestrators.

---

## 9. Concurrency Strategy

SaaS applications with mobile workforces face high concurrency during shift start/end times.

### 9.1 Idempotency Keys for Mobile Sync
Mobile clients often experience poor network at construction sites. They may send a `CHECK_IN` event, drop connection, and retry.
- **Mechanism:** The mobile app generates a UUID `event_id` or `idempotency_key` upon event capture.
- **Server Handling:** 
  ```sql
  INSERT INTO attendance_events (id, ...) VALUES (...) ON CONFLICT (id) DO NOTHING;
  ```
  If the key exists, the server returns 200 OK immediately without re-processing.

### 9.2 Optimistic Locking for Balance Updates
When updating leave balances or workflow statuses, we prevent lost updates using version columns.
- **Prisma implementation:**
  Every update includes the expected version:
  ```typescript
  const updated = await prisma.leaveBalance.update({
    where: { id: balanceId, version: currentVersion },
    data: { balance: newBalance, version: { increment: 1 } }
  });
  // If no rows affected, throw ConcurrencyException and ask client to retry.
  ```

### 9.3 Row-Level Locking (Pessimistic) for Payroll
During payroll generation, we cannot allow attendance or leave data to mutate for the processing period.
- **Action:** We transition the `PayrollRun` to `LOCKED`.
- **Database:** Any mutating query to `AttendanceEvent` or `LeaveRequest` checks the `PayrollRun` status for that date. If locked, the write is rejected at the API level.

### 9.4 Specific Scenarios
- **Duplicate Check-in:** Prevented by Idempotency keys. If a totally new check-in is attempted for the same shift, the Attendance Engine detects an open session and throws `ATT_001`.
- **Concurrent Leave Approval:** Handled by Optimistic Locking on the `ApprovalRequest` record. Second approver gets "Workflow state has changed" error.

---

## 10. Offline Attendance Sync

Per ADR-006, attendance is event-sourced. Mobile apps can function offline and sync later.

### 10.1 Event Sync Contract
The mobile client stores events in local SQLite. When network returns, it submits an array of events:
```json
{
  "events": [
    {
      "eventId": "uuid-1",
      "captureTimestamp": "2026-09-21T08:00:00Z",
      "eventType": "CHECK_IN",
      "gpsLat": 12.9716,
      "gpsLng": 77.5946,
      "gpsAccuracy": 10.5,
      "deviceId": "dev_xyz",
      "faceVerificationRef": "blob_ref_1"
    }
  ]
}
```

### 10.2 Validation Rules
1. **Historical Immutability:** Clients cannot rewrite events. The server accepts new events, evaluates them against the `SiteLocationPolicySnapshot` active at the `captureTimestamp`, and appends them.
2. **Time Tamper Resistance:** The server cross-checks `captureTimestamp` against the server receipt time. If the drift is extreme (e.g., > 24 hours), the event is flagged with a `SYNC_DELAY_WARNING` exception for HR review.
3. **Server Authority:** The server evaluates the GPS coordinates against the geofence. The client **never** says "I am in the geofence"; it only provides coordinates.

---

## 11. Infrastructure

### 11.1 Deployment Topology

```mermaid
flowchart TD
    INTERNET[Internet] --> NGINX[Nginx / Load Balancer]
    NGINX --> API1[API Container 1]
    NGINX --> API2[API Container 2]
    
    API1 --> DB[(PostgreSQL Primary)]
    API2 --> DB
    
    API1 --> REDIS[(Redis Cache / Queue)]
    API2 --> REDIS
    
    WORKER1[Worker Container 1] --> REDIS
    WORKER1 --> DB
    
    API1 --> S3[Object Storage]
    WORKER1 --> S3
```

- **API Containers:** Handle synchronous HTTP requests. Stateless.
- **Worker Containers:** Run the same codebase but only process BullMQ queues. Do not accept HTTP traffic.
- **Database:** Managed PostgreSQL (e.g., AWS RDS).
- **Object Storage:** Abstracted via an `StorageService` interface in the application, backed by AWS S3 or MinIO.

### 11.2 CI/CD Pipeline
- **Lint & Test:** Jest tests run on PR (Unit tests, isolated DB tests).
- **Build:** Docker images built and tagged with Git SHA.
- **Deploy:** Zero-downtime deployment (blue/green or rolling update).
- **Migrations:** Prisma migrations run automatically before new API containers accept traffic. Designed to be backward compatible (expand/contract).

---

## 12. Security Overview

Detailed in `30_SECURITY.md`, summarized here for architectural completeness:

### 12.1 Data Protection
- **In Transit:** TLS 1.3 enforced at the Load Balancer. No HTTP allowed.
- **At Rest:** Database disk encryption (KMS).
- **Column-Level Encryption:** Applied at the ORM/App layer using a crypto provider for highly sensitive fields:
  - `employee_face_enrollments.template_ref` (Opaque identifier sent to Face Provider)
  - `employee_salaries.bank_account_number`
  
### 12.2 Device & Network Security
- **Device Management:** Mobile logins register the `deviceId`. Changing devices requires HR approval to prevent buddy-punching via shared accounts.
- **CORS:** Strict origins configured for the Web UI. Mobile apps use custom API keys/User-Agents.
- **Rate Limiting:** IP-based throttling at Nginx and ThrottlerModule to prevent brute force on `/auth` endpoints.

---
*End of Document. Refer to specific domain documents (e.g., `13_ATTENDANCE_ENGINE.md`, `28_COMPLIANCE.md`) for module-level architectural detail.*
