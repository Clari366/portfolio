# API Architecture

This document defines the REST API architectural standards for the Construction Workforce HRM backend. It provides explicit guidelines and patterns that all developers must follow when building API endpoints using NestJS.

The primary goals of this architecture are:
1. **Consistency**: A predictable structure and response format simplifies frontend and mobile app development.
2. **Resilience**: Features like idempotency and strict validation ensure data integrity, especially critical for mobile clients operating on spotty construction site networks.
3. **Security**: Robust rate limiting, standard security headers, and strict payload validation protect the system.

---

## 1. REST API Design Principles

The API follows pragmatic RESTful principles. We use resource-oriented URIs where possible, but allow action-oriented endpoints for complex business operations.

### 1.1 Base Path and Versioning

All API routes must be prefixed with the base path and version:

```text
/api/v1
```

- **URI Versioning**: We use URI versioning (e.g., `v1`).
- **Additive Changes**: Non-breaking changes (adding fields, new endpoints) must be added to the current version.
- **Breaking Changes**: If a breaking change is absolutely necessary, it requires a new version (e.g., `v2`). However, `v1` must never be broken for existing clients.

### 1.2 Resource-Oriented URLs

Endpoints should primarily use plural nouns representing resources.

**Examples:**
- `GET /api/v1/employees` - List employees
- `GET /api/v1/employees/:id` - Get a specific employee
- `GET /api/v1/employees/:id/work-assignments` - Get sub-resources (work assignments for an employee)

### 1.3 Standard HTTP Methods

| Method   | Usage | Description |
| :---     | :---  | :--- |
| `GET`    | Read  | Retrieve resources or a single resource. Must be idempotent and safe. |
| `POST`   | Create| Create a new resource. Not idempotent. |
| `PUT`    | Replace| Completely replace a resource. Idempotent. |
| `PATCH`  | Update| Partially update a resource. |
| `DELETE` | Delete| Soft-delete a resource. Idempotent. |

### 1.4 Action Endpoints

For operations that do not neatly map to CRUD on a single resource, use a `POST` method with an action verb at the end of the URL.

**Examples:**
- `POST /api/v1/attendance/check-in`
- `POST /api/v1/attendance/check-out`
- `POST /api/v1/payroll/runs/:id/lock`
- `POST /api/v1/employees/:id/activate`

---

## 2. Standard Response Envelope

To simplify parsing on mobile and frontend clients, **all** API responses must follow a strict envelope structure.

### 2.1 Success Response

```json
{
  "success": true,
  "data": {
    "id": "e2a4b8f0-1c3a-4b7e-8c9f-3e2a1b4c5d6e",
    "firstName": "Amit",
    "lastName": "Kumar"
  },
  "message": "Employee created successfully",
  "meta": {
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 145,
      "totalPages": 8
    }
  }
}
```
- `success`: Always `true` for 2xx status codes.
- `data`: The requested resource or array of resources.
- `message`: (Optional) A human-readable success message.
- `meta`: (Optional) Metadata, primarily used for pagination.

### 2.2 Error Response

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Input validation failed",
    "details": [
      {
        "field": "email",
        "message": "Must be a valid email address"
      }
    ]
  }
}
```
- `success`: Always `false` for 4xx and 5xx status codes.
- `error.code`: A standardized string code (e.g., `AUTH_001`, `VALIDATION_ERROR`, `RESOURCE_NOT_FOUND`).
- `error.message`: A human-readable error message.
- `error.details`: (Optional) Array of specific errors, useful for form field validation.

### 2.3 NestJS Implementation Strategy

The envelope must be enforced globally using a NestJS `Interceptor` for success responses and an `ExceptionFilter` for error responses.

#### Success Interceptor Example

```typescript
import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface Response<T> {
  success: boolean;
  data: T;
  message?: string;
  meta?: any;
}

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, Response<T>> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<Response<T>> {
    return next.handle().pipe(
      map((res) => {
        // If the controller already provided a paginated structure, unpack it
        const data = res?.data !== undefined ? res.data : res;
        const meta = res?.meta;
        const message = res?.message;

        return {
          success: true,
          data,
          ...(message && { message }),
          ...(meta && { meta }),
        };
      }),
    );
  }
}
```

#### Exception Filter Example

```typescript
import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = 'An unexpected error occurred';
    let details = undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const resp = exception.getResponse() as any;
      
      if (typeof resp === 'object') {
        code = resp.code || (status === 400 ? 'VALIDATION_ERROR' : 'HTTP_ERROR');
        message = resp.message || exception.message;
        details = resp.details || (Array.isArray(resp.message) ? resp.message : undefined);
      } else {
        message = resp;
      }
    }

    response.status(status).json({
      success: false,
      error: {
        code,
        message: Array.isArray(message) ? message[0] : message,
        details,
      },
    });
  }
}
```

---

## 3. Pagination, Filtering, and Sorting Standard

Consistent query parameters for listing endpoints are vital.

### 3.1 Query Parameters

- **Pagination**: `?page=1&limit=20`
  - Default `page`: 1
  - Default `limit`: 20
  - Maximum `limit`: 100
  - *Note: For high-volume endpoints (e.g., Audit Logs, raw Attendance Events), use cursor-based pagination: `?cursor=c8f...&limit=50`.*
- **Filtering**:
  - Direct match: `?status=ACTIVE&site_id=123`
  - Operators (using bracket notation): `?date[gte]=2026-09-01&salary[lt]=50000`
- **Sorting**: `?sort=-created_at,name` (Prefix with `-` for descending).
- **Search**: `?q=Amit` (Performs full-text search across predefined indexed fields like name, phone, code).

### 3.2 Prisma Translation Example

To prevent boilerplate, we use a utility function to parse the request query into a Prisma query object.

```typescript
import { Prisma } from '@prisma/client';

export function buildPrismaQuery(query: any): {
  where: any;
  orderBy: any;
  skip: number;
  take: number;
} {
  const { page = 1, limit = 20, sort, q, ...filters } = query;
  
  // 1. Pagination
  const take = Math.min(parseInt(limit, 10), 100);
  const skip = (parseInt(page, 10) - 1) * take;

  // 2. Sorting
  let orderBy = [];
  if (sort) {
    orderBy = sort.split(',').map(field => {
      if (field.startsWith('-')) {
        return { [field.substring(1)]: 'desc' };
      }
      return { [field]: 'asc' };
    });
  } else {
    orderBy = [{ createdAt: 'desc' }];
  }

  // 3. Filtering
  const where: any = {};
  for (const [key, value] of Object.entries(filters)) {
    // Basic implementation handling direct matches and simple operators
    if (typeof value === 'object' && value !== null) {
      where[key] = {};
      if (value['gte']) where[key].gte = value['gte'];
      if (value['lte']) where[key].lte = value['lte'];
      if (value['gt']) where[key].gt = value['gt'];
      if (value['lt']) where[key].lt = value['lt'];
    } else {
      where[key] = value;
    }
  }

  return { where, orderBy, skip, take };
}
```

*In the controller:*
```typescript
@Get()
async findAll(@Query() query: any, @Req() req: AuthenticatedRequest) {
  const { where, orderBy, skip, take } = buildPrismaQuery(query);
  
  // NEVER trust client organization_id. Inject from token context.
  where.organizationId = req.user.organizationId;

  const [items, total] = await this.prisma.$transaction([
    this.prisma.employee.findMany({ where, orderBy, skip, take }),
    this.prisma.employee.count({ where })
  ]);

  return {
    data: items,
    meta: {
      pagination: {
        page: parseInt(query.page || 1, 10),
        limit: take,
        total,
        totalPages: Math.ceil(total / take)
      }
    }
  };
}
```

---

## 4. Idempotency Strategy

Mobile apps used on construction sites frequently experience connection drops. If an API request times out on the client, the client may retry. For state-changing operations (like clocking in or processing payroll), this can result in duplicate entries.

### 4.1 Required Endpoints
Idempotency must be implemented for:
- `/api/v1/attendance/check-in`
- `/api/v1/attendance/check-out`
- `/api/v1/payroll/runs/:id/lock`
- `/api/v1/payments/process`
- Leave Request Submissions

### 4.2 How it Works
1. The client generates a unique UUID (v4) for the operation.
2. The client sends this in the header: `X-Idempotency-Key: <uuid>`.
3. The server checks Redis using a composite key: `idempotency:{userId}:{idempotencyKey}`.
4. **State: Not Found**: The server marks the key as `PROCESSING` in Redis with a short TTL (e.g., 60s), executes the request, caches the HTTP response against the key with a 24-hour TTL, and returns the response.
5. **State: PROCESSING**: The server returns `409 Conflict` (or `425 Too Early`), indicating a concurrent request is already handling this.
6. **State: CACHED_RESPONSE**: The server immediately returns the cached HTTP status and JSON body.

### 4.3 NestJS `@Idempotent()` Decorator and Interceptor

We implement this via a custom guard/interceptor to keep controllers clean.

```mermaid
sequenceDiagram
    participant Client
    participant API
    participant Redis
    participant Database

    Client->>API: POST /check-in (X-Idempotency-Key: 123)
    API->>Redis: SETNX key:123 "PROCESSING"
    alt Key already exists and is PROCESSING
        Redis-->>API: 0 (Failed)
        API-->>Client: 409 Conflict (Please wait)
    else Key exists and has CACHED_RESPONSE
        Redis-->>API: { cached response JSON }
        API-->>Client: 200 OK (Returns cached response)
    else Key is new
        Redis-->>API: 1 (Success)
        API->>Database: Perform Check-in
        Database-->>API: Success
        API->>Redis: SET key:123 "{response}" EX 86400
        API-->>Client: 200 OK
    end
```

---

## 5. Rate Limiting Standard

To protect the backend from abuse, scraping, and accidental DDoS from buggy mobile clients, strict rate limits are applied at the gateway/application level using Redis.

### 5.1 Limit Tiers

| Scope | Limit | Window | Notes |
| :--- | :--- | :--- | :--- |
| **Global IP** | 100 req | 1 minute | Basic protection against unauthenticated flood. |
| **Global User** | 300 req | 1 minute | Per `userId` (extracted from JWT). |
| **Auth/Login**| 5 req | 1 minute | Per IP. Protects against brute-forcing. |
| **File Uploads**| 20 req| 1 minute | Per User. Expensive S3 operations. |

### 5.2 Implementation
Use `@nestjs/throttler` backed by `throttler-storage-redis`.

```typescript
// app.module.ts
import { ThrottlerModule } from '@nestjs/throttler';
import { ThrottlerStorageRedisService } from 'nestjs-throttler-storage-redis';

@Module({
  imports: [
    ThrottlerModule.forRoot({
      ttl: 60,
      limit: 100, // Default fallback
      storage: new ThrottlerStorageRedisService('redis://localhost:6379'),
    }),
  ],
})
export class AppModule {}
```

---

## 6. Validation Standard

Never trust client input. All incoming JSON bodies, query parameters, and URL parameters must be strictly validated before reaching the controller logic.

### 6.1 Tools
We use `class-validator` and `class-transformer` alongside NestJS's built-in `ValidationPipe`.

### 6.2 Global Validation Rules
The global pipe must be configured with:
- `whitelist: true` - Automatically strip properties that do not have decorators. Prevents mass-assignment vulnerabilities.
- `forbidNonWhitelisted: true` - (Optional but recommended) Throw an error if unknown properties are passed.
- `transform: true` - Automatically transform payloads to DTO object instances.

```typescript
// main.ts
import { ValidationPipe } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidNonWhitelisted: true,
    transformOptions: {
      enableImplicitConversion: true, // Allows automatic string->number conversion for queries
    },
  }));
  // ...
}
```

### 6.3 DTO Example

```typescript
import { IsString, IsNotEmpty, IsUUID, IsOptional, IsEnum, MaxLength } from 'class-validator';

export enum WorkAssignmentType {
  FULL_TIME = 'FULL_TIME',
  CONTRACT = 'CONTRACT'
}

export class CreateWorkAssignmentDto {
  @IsUUID()
  @IsNotEmpty()
  employeeId: string;

  @IsUUID()
  @IsNotEmpty()
  siteId: string;

  @IsEnum(WorkAssignmentType)
  @IsNotEmpty()
  type: WorkAssignmentType;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  notes?: string;
}
```

---

## 7. Security and Headers

### 7.1 Helmet
Helmet must be enabled to set standard HTTP security headers (HSTS, X-Content-Type-Options, X-Frame-Options).

```typescript
import helmet from 'helmet';
// in bootstrap()
app.use(helmet());
```

### 7.2 CORS (Cross-Origin Resource Sharing)
CORS must be strictly configured to prevent unauthorized web clients from making requests.

- **Development**: Wildcard `*` or `localhost:*` allowed.
- **Production**: Strictly limited to the specific domains of the Admin Web App and Customer Portals (e.g., `https://admin.construction-hrm.com`). Mobile apps usually bypass CORS issues but headers must still be secure.

### 7.3 Multi-Tenant Data Isolation
As stated in architectural principles, **tenant context (Organization ID) must NEVER be sourced from client payloads or query parameters.**

It must be extracted from the authenticated JWT session by a custom Guard, attached to the `Request` object, and automatically applied to all database queries by the controller or service.

```typescript
// Example of what NOT to do:
// query: { organizationId: 'foo' } -> DANGEROUS!

// Example of what TO do:
const orgId = req.user.organizationId;
await this.prisma.employee.findMany({ where: { organizationId: orgId } });
```
