# 26. Testing Strategy

This document defines the comprehensive testing strategy for the Construction Workforce HRM backend. Given the multi-tenant architecture, complex domain rules (payroll, compliance), and strict security requirements, a rigorous testing approach is mandatory.

## 1. Testing Pyramid

The backend testing suite follows a structured testing pyramid, balancing execution speed with confidence.

### 1.1 Unit Tests (70%)
**Focus:** Business logic, calculations, rule evaluation, and isolated components.
**Tools:** Jest
**Scope:**
- Services and use cases where external dependencies can be easily mocked.
- Domain models and value objects.
- Pure calculation functions (e.g., payroll math, late minute calculation).
- Compliance rule evaluation engines.

### 1.2 Integration Tests (20%)
**Focus:** Database queries, Prisma middleware, Redis interactions, and module boundaries.
**Tools:** Jest, PostgreSQL (Testcontainers), Redis
**Scope:**
- Repository layer and complex Prisma queries (especially those with complex `where` clauses).
- Redis caching mechanisms and BullMQ job enqueueing/processing.
- Multi-tenant data scoping logic at the database level.
- Event handlers processing internal domain events.

### 1.3 E2E Tests (10%)
**Focus:** Full HTTP request lifecycle, authentication, guards, interceptors, and response serialization.
**Tools:** Jest, Supertest, PostgreSQL (Testcontainers)
**Scope:**
- REST API endpoints.
- JWT authentication and token validation.
- Role-Based Access Control (RBAC) guards.
- Input validation pipes and global error exception filters.
- Complete feature workflows (e.g., Onboard Worker -> Assign Shift -> Mark Attendance).

---

## 2. Tenant Isolation Testing (CRITICAL)

In a shared-schema multi-tenant architecture, preventing cross-tenant data leakage is the highest priority. Tenant context is derived from the authenticated session, NEVER from client-supplied payload parameters.

### 2.1 The Cross-Tenant Test Pattern

Every single domain module MUST include an E2E test verifying tenant isolation.

**Pattern Steps:**
1. Create Organization A, User A (Admin), and Data Entity A.
2. Create Organization B, User B (Admin).
3. Authenticate as User A (acquire JWT A).
4. Attempt to access (GET, PUT, DELETE) Data Entity B using JWT A.
5. Assert a `404 Not Found` or `403 Forbidden` response.

### 2.2 Example: Tenant Isolation E2E Test

```typescript
// test/e2e/tenant-isolation.e2e-spec.ts
import * as request from 'supertest';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { AppModule } from '../../src/app.module';
import { TestDataFactory } from '../utils/test-data-factory';

describe('Tenant Isolation E2E', () => {
  let app: INestApplication;
  let factory: TestDataFactory;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    factory = new TestDataFactory(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it('User from Org A cannot access Project from Org B', async () => {
    // 1. Setup Org A
    const orgA = await factory.createOrganization({ name: 'Alpha Builders' });
    const userA = await factory.createUser(orgA.id, 'admin');
    const tokenA = await factory.generateAuthToken(userA.id, orgA.id);

    // 2. Setup Org B and Data B
    const orgB = await factory.createOrganization({ name: 'Beta Constructors' });
    const userB = await factory.createUser(orgB.id, 'admin');
    const projectB = await factory.createProject(orgB.id, { name: 'Beta Tower' });

    // 3. Authenticate as User A and attempt to access Data B
    const response = await request(app.getHttpServer())
      .get(`/api/v1/projects/${projectB.id}`)
      .set('Authorization', `Bearer ${tokenA}`);

    // 4. Assert isolation
    // Returning 404 is preferred over 403 to prevent ID enumeration
    expect(response.status).toBe(404);
  });
});
```

---

## 3. Domain-Specific Critical Path Tests

Certain domains contain mission-critical logic that requires exhaustive testing of edge cases.

### 3.1 Attendance
- **Cross-Midnight Shifts:** Tests must verify that a shift starting at 22:00 and ending at 06:00 is correctly attributed to the starting date's working hours, and that checkout is properly processed on the next calendar day.
- **Exact Late Minute Calculations:** Verify grace periods. If start is 09:00 with a 15-min grace, 09:14 is 0 late minutes; 09:16 is 16 late minutes (grace period forfeited).
- **Break Calculations:** Assert exact deduction of unpaid breaks from total working hours.
- **Offline Sync Deduplication:** Submit the same offline attendance event twice and assert idempotency.

### 3.2 Payroll
- **Statutory Deductions:** Assert exact mathematical outputs (to 2 decimal places) for PF (12%), ESI (0.75% / 3.25%), and PT based on state slabs.
- **Prorated Calculations:** Test mid-month joiners and leavers for correct basic pay proration.
- **Overtime Multiplier Math:** Ensure OT hours mapped to OT rates (e.g., 1.5x or 2.0x) produce the correct gross addition.
- **Floating Point Precision:** All financial tests must use string/Decimal assertions, not Javascript floats.

### 3.3 Geofence
- **Haversine Math:** Test distance calculations server-side.
- **Edge Cases:**
  - Exactly on boundary (e.g., 50.0 meters from center with a 50m radius).
  - 1 meter outside boundary (51.0 meters).
- **GPS Accuracy Thresholds:** Reject coordinates with accuracy > 100m even if the lat/lng falls within the fence.

### 3.4 Compliance
- **Version Resolution:** Rules are effective-dated. Test that an attendance event generated on 2024-03-31 uses V1 of the minimum wage rule, while an event on 2024-04-01 uses V2.

### 3.5 Workflows
- **Parallel Approvals:** Test state transitions when multiple parallel approvals are required.
- **Delegation:** Ensure delegated approvers can act on items, but original approvers can still override.
- **Escalation:** Fast-forward time (in tests) to trigger auto-escalation paths.

---

## 4. Test Data Management

Complex data graphs require a robust factory pattern for test data generation.

### 4.1 Factory Pattern
We utilize a Factory pattern (custom builders based on the `fishery` or `faker` library) to construct valid entity graphs without manually satisfying foreign key constraints every time.

```typescript
// test/utils/factories/worker.factory.ts
export class WorkerFactory {
  static build(overrides: Partial<Worker> = {}): Worker {
    return {
      id: uuid(),
      organization_id: overrides.organization_id || uuid(),
      first_name: 'John',
      last_name: 'Doe',
      status: WorkerStatus.ACTIVE,
      created_at: new Date(),
      updated_at: new Date(),
      ...overrides
    };
  }
}
```

### 4.2 Database Cleanup
To ensure test isolation without the massive performance penalty of truncating tables between every test, we use PostgreSQL Transaction Rollbacks (`SAVEPOINT`) or specialized cleanup scripts.

- **Unit Tests:** No DB required.
- **Integration/E2E Tests:** Use a global setup to run migrations on a Testcontainer. Use `beforeEach` to start a transaction and `afterEach` to rollback.

```typescript
// Transactional wrapper pseudo-code for integration tests
beforeEach(async () => {
  await prisma.$executeRawUnsafe('BEGIN');
  await prisma.$executeRawUnsafe('SAVEPOINT test_start');
});

afterEach(async () => {
  await prisma.$executeRawUnsafe('ROLLBACK TO SAVEPOINT test_start');
});
```
*Note: If transaction wrapping interferes with application logic that manages its own transactions, fallback to targeted TRUNCATE cascades via a fast cleanup utility.*

---

## 5. Security & RBAC Testing

The system implements 14 distinct roles. Endpoint access must be rigorously verified against the matrix defined in `04_USER_ROLES.md`.

### 5.1 Endpoint Role Matrix Testing
For a given endpoint, tests iterate through all roles to assert correct `200 OK` vs `403 Forbidden` behavior.

```typescript
describe('GET /api/v1/payroll/runs/:id', () => {
  const allowedRoles = ['org_admin', 'payroll_manager'];
  const allRoles = ['org_admin', 'project_manager', 'site_engineer', 'payroll_manager', 'worker', /* ... */];

  test.each(allRoles)('Role %s access', async (role) => {
    const token = await factory.generateAuthTokenForRole(role);
    const response = await request(app.getHttpServer())
      .get(`/api/v1/payroll/runs/${testRunId}`)
      .set('Authorization', `Bearer ${token}`);

    if (allowedRoles.includes(role)) {
      expect(response.status).toBe(200);
    } else {
      expect(response.status).toBe(403);
    }
  });
});
```

### 5.2 Data Scope Testing
Access control is not just Boolean (can/cannot). It involves scopes.

- **Test:** A `supervisor` requests the `/api/v1/attendance` list.
- **Assertion:** Ensure the payload ONLY contains workers explicitly assigned to their active shifts/teams, even though other workers exist in the same project.

---

## 6. Mocking Strategy

External boundaries must be strictly controlled to ensure deterministic tests.

### 6.1 What to Mock
- **Face Verification Provider:** Never call AWS Rekognition or Azure Face API during tests. Mock the provider interface to return predictable similarity scores.
- **Communication Gateways:** Mock SMS (Twilio, Gupshup) and Email (SendGrid, SES) providers. Use spys to assert that specific payloads were formatted correctly.
- **Cloud Storage:** Mock S3 presigned URL generation.

### 6.2 What NOT to Mock
- **The Database:** Do NOT use Prisma mock libraries (e.g., `prisma-mock`). They fail to replicate real RDBMS behaviors like cascading deletes, unique constraints, and transaction isolation. Use real PostgreSQL via Testcontainers.
- **Redis:** Use a real Redis instance (via Testcontainers) for integration tests involving queues or caches.

```typescript
// Mocking the Face Provider
const mockFaceProvider = {
  compareFaces: jest.fn().mockResolvedValue({
    match: true,
    confidence: 98.5,
    liveness_verified: true
  })
};

const moduleFixture = await Test.createTestingModule({
  imports: [AppModule],
})
.overrideProvider(FaceVerificationProvider)
.useValue(mockFaceProvider)
.compile();
```

---

## 7. CI/CD Integration

Automated testing is a gatekeeper in the deployment pipeline.

### 7.1 Execution Strategy
- **Pre-commit Hooks:** Run Linters (ESLint), Prettier, and fast Unit Tests using `husky` and `lint-staged`.
- **Pull Request (PR) Checks:**
  - Run the entire test suite (Unit, Integration, E2E).
  - Spin up PostgreSQL and Redis Testcontainers within the CI environment (e.g., GitHub Actions).
  - Enforce coverage thresholds.

### 7.2 Coverage Requirements
- PRs are automatically blocked if overall statement coverage drops below **85%**.
- Critical modules (Payroll math, Attendance rules, Authentication) demand **95%+** coverage.

### 7.3 Pipeline Optimization
To prevent long CI times:
1. **Parallelization:** Shard tests across multiple CI runners.
2. **Separation:** Keep fast unit tests in a separate step from DB-heavy integration/E2E tests. Fail fast on unit test failures.
3. **Caching:** Cache NPM dependencies and Prisma generated clients between pipeline runs.

```yaml
# Example GitHub Actions snippet for separation
jobs:
  unit-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - run: npm ci
      - run: npm run test:unit

  e2e-tests:
    needs: unit-tests
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:15
        env:
          POSTGRES_USER: test
          POSTGRES_PASSWORD: test
          POSTGRES_DB: testdb
        ports:
          - 5432:5432
      redis:
        image: redis:7
        ports:
          - 6379:6379
    steps:
      - uses: actions/checkout@v3
      - run: npm ci
      - run: npx prisma migrate deploy
      - run: npm run test:e2e
```
