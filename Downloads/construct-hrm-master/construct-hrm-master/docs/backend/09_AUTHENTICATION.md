# 09. Authentication Architecture

## 1. Authentication Architecture Overview

The Construction Workforce HRM SaaS employs a stateless, token-based authentication architecture designed to balance security, scalability, and performance. The system uses JSON Web Tokens (JWT) for access control and opaque refresh tokens for session longevity. 

Key architectural principles include:
- **Stateless Access Tokens**: Access tokens are self-contained JWTs validated computationally by the backend without database lookups. This allows high-throughput API endpoints to authenticate requests in milliseconds.
- **Stateful Refresh Tokens**: Refresh tokens are opaque strings stored securely in Redis and the PostgreSQL database, bound to specific device fingerprints and sessions. They provide a mechanism to renew access without frequent re-authentication by the user.
- **Fast Revocation**: A Redis-backed token blacklist ensures that even though access tokens are stateless, they can be reliably revoked before their natural expiration in the event of a logout, password change, or security event.
- **Multi-Tenant Isolation**: The authentication context strictly bounds all operations to the authenticated user's organization, as mandated by [ADR-005](../49_ARCHITECTURE_DECISIONS.md). The `organization_id` is derived exclusively from the token payload, never from a client-provided parameter.
- **Device Trust**: Mobile authentication includes hardware binding to mitigate buddy-punching and unauthorized device usage, a critical requirement for remote construction sites.

---

## 2. JWT Structure

### Access Token
The access token is a signed JWT. We use asymmetric encryption (`RS256`) in production for enhanced security, allowing isolated microservices (if introduced later) to verify tokens using a public key without sharing a secret. For local development, `HS256` can be used.

**Access Token Claims Interface:**
```typescript
/**
 * Standardized payload embedded within the JWT Access Token.
 * Extends standard JWT claims.
 */
interface AccessTokenPayload {
  /** 
   * Subject (Standard Claim): The unique User ID (UUID) 
   */
  sub: string;
  
  /** 
   * Organization ID: The active tenant context for this token.
   * If a user belongs to multiple orgs, they hold a token specifically for the active one.
   */
  org: string;
  
  /** 
   * Array of role identifiers assigned to the user within this organization context.
   * Examples: ['SUPERVISOR', 'WORKER']
   */
  roles: string[];
  
  /** 
   * Optional Device ID: Bound device fingerprint. 
   * Critical for mobile clients ensuring attendance is marked from an authorized device.
   */
  deviceId?: string;
  
  /** 
   * Explicit token type identifier to prevent a leaked refresh token 
   * (if it were a JWT, which it isn't in our architecture) from being used as an access token.
   */
  type: 'access';
  
  /** 
   * Issued At (Standard Claim): Unix timestamp 
   */
  iat: number;
  
  /** 
   * Expiration Time (Standard Claim): Unix timestamp 
   */
  exp: number;
}
```

**Access Token Lifetime:** 
- **15 minutes.** 
- **Rationale:** A short lifetime drastically reduces the window of opportunity for a compromised token. Because the refresh mechanism is handled transparently by the client (via Axios interceptors or similar), the user experience is unaffected by this short TTL.

### Refresh Token
The refresh token is an opaque, cryptographically secure random string. It is never signed like a JWT; instead, its hash is stored in the database and Redis for fast lookup and verification.

**Generation Strategy:**
```typescript
import { randomBytes, createHash } from 'crypto';

// Generate raw token to send to client
const rawRefreshToken = randomBytes(40).toString('hex');

// Hash token to store in database/Redis
const hashedToken = createHash('sha256').update(rawRefreshToken).digest('hex');
```

**Refresh Token Metadata (stored in DB and cached in Redis):**
```typescript
interface RefreshTokenRecord {
  /** Unique primary key for the token record */
  id: string; 
  
  /** The user this token belongs to */
  userId: string;
  
  /** The organization context this token was issued for */
  organizationId: string;
  
  /** SHA-256 hash of the plain token. The plain token is NEVER stored. */
  tokenHash: string; 
  
  /** Hardware or software device fingerprint */
  deviceId: string;
  
  /** IP address from which the token was requested */
  ipAddress: string;
  
  /** User-Agent string for session management display */
  userAgent: string;
  
  /** When the token was issued */
  issuedAt: Date;
  
  /** When the token expires naturally */
  expiresAt: Date;
  
  /** If revoked manually or via security event, the timestamp */
  revokedAt: Date | null;
  
  /** 
   * Token Rotation Tracking: 
   * Points to the ID of the new token that replaced this one. 
   * Crucial for detecting replay attacks.
   */
  replacedByTokenId: string | null; 
}
```

**Refresh Token Lifetime:** 
- **Web (Browser):** 7 days
- **Mobile App:** 30 days (Mobile users expect longer persistent sessions)
- **Rotation Policy:** Strict Rotation. Every time a refresh token is used, a completely new one is issued, and the old one is invalidated and linked via `replacedByTokenId`.

---

## 3. Login Flow

The login flow accommodates various entry points: email/password for office staff (HR, Finance, Owners) and mobile/OTP for site workers. It natively handles users belonging to multiple organizations.

### Flow Diagram

```mermaid
sequenceDiagram
    autonumber
    participant C as Client (Web/Mobile)
    participant A as Auth Controller
    participant S as Auth Service
    participant D as Database
    participant R as Redis Cache

    C->>A: POST /api/v1/auth/login { identifier, credentials, deviceMetadata }
    A->>S: validateCredentials()
    
    alt is email/password
        S->>D: Find User by email
        D-->>S: User record + password hash
        S->>S: verifyPasswordHash(password)
    else is mobile/OTP
        S->>D: Find User by mobile
        D-->>S: User record
        S->>S: verifyOTP(otp)
    end
    
    S->>D: resolveActiveMemberships(userId)
    D-->>S: List of organization memberships
    
    alt User has multiple orgs & no targetOrgId provided
        S-->>A: 428 Precondition Required (Select Org)
        A-->>C: { requiresOrgSelection: true, orgs: [{id, name, role}] }
        note over C,A: Client prompts user to pick an organization
        C->>A: POST /api/v1/auth/login { ..., targetOrgId }
    end
    
    S->>S: verifyMembershipStatus(userId, targetOrgId)
    
    alt MFA Required for Role/Org
        S-->>A: 202 Accepted (MFA Required)
        A-->>C: { mfaRequired: true, temporaryToken: '...' }
        note over C,A: Client redirects to MFA verification screen
    else MFA Not Required or Verified
        S->>S: generateTokens(userId, targetOrgId, deviceId)
        S->>D: insertRefreshTokenRecord(metadata)
        S->>R: cacheRefreshToken(metadata)
        S->>D: auditLog('LOGIN_SUCCESS', { ip, deviceId })
        S-->>A: { accessToken, refreshToken, user, org }
        A-->>C: 200 OK + Tokens
    end
```

---

## 4. Token Refresh Flow

Token rotation is the primary defense against stolen refresh tokens. If an attacker steals a refresh token and uses it, they get a new pair. When the legitimate user later tries to use the stolen (and now rotated) token, the backend detects a **Replay Attack**.

### Refresh Endpoint
**POST** `/api/v1/auth/refresh`
**Payload:** `{ "refreshToken": "string" }`

### Logic Implementation

```typescript
async function handleRefresh(reqToken: string, deviceId: string) {
  const reqTokenHash = createHash('sha256').update(reqToken).digest('hex');
  
  // 1. Fetch token record from DB/Redis
  const tokenRecord = await prisma.refreshToken.findUnique({
    where: { tokenHash: reqTokenHash }
  });

  if (!tokenRecord) {
    throw new UnauthorizedException('AUTH_INVALID_TOKEN');
  }

  // 2. Replay Attack Detection
  if (tokenRecord.revokedAt !== null || tokenRecord.replacedByTokenId !== null) {
    // Alert! An already used/revoked token was presented.
    // This implies either the legitimate client has a bug, or the token was stolen and used.
    
    // Revoke ALL tokens for this user's device to secure the account
    await revokeAllTokensForDevice(tokenRecord.userId, tokenRecord.deviceId);
    
    // Log security event
    await auditLog('SECURITY_REPLAY_ATTACK', { userId: tokenRecord.userId, deviceId });
    
    throw new UnauthorizedException('AUTH_REFRESH_TOKEN_REUSE');
  }

  // 3. Verify expiry
  if (new Date() > tokenRecord.expiresAt) {
    throw new UnauthorizedException('AUTH_TOKEN_EXPIRED');
  }

  // 4. Validate user and org status (ensure they weren't disabled since last refresh)
  const membership = await verifyUserMembership(tokenRecord.userId, tokenRecord.organizationId);
  
  if (!membership.isActive) {
    throw new UnauthorizedException('AUTH_ACCOUNT_SUSPENDED');
  }

  // 5. Generate new pair
  const { accessToken, newRefreshToken } = generateTokenPair(
    tokenRecord.userId, 
    tokenRecord.organizationId, 
    membership.roles
  );

  const newHash = createHash('sha256').update(newRefreshToken).digest('hex');

  // 6. Transactionally update old token and insert new token
  await prisma.$transaction([
    prisma.refreshToken.update({
      where: { id: tokenRecord.id },
      data: { 
        revokedAt: new Date(),
        replacedByTokenId: 'PENDING_NEW_ID' // updated properly in real implementation
      }
    }),
    prisma.refreshToken.create({
      data: {
        userId: tokenRecord.userId,
        organizationId: tokenRecord.organizationId,
        tokenHash: newHash,
        deviceId: tokenRecord.deviceId,
        // ... metadata
      }
    })
  ]);

  return { accessToken, refreshToken: newRefreshToken };
}
```

---

## 5. Logout Flow

Logout ensures the complete termination of the session, both on the client and the server.

**Endpoint:** `POST /api/v1/auth/logout`

**Execution Steps:**
1. **Identify the Token:** Extract the Access Token from the `Authorization` header.
2. **Blacklist Access Token:**
   - Since access tokens are stateless, we cannot "delete" them from the database.
   - We extract the `exp` (expiry) claim from the token.
   - We insert the token's signature (or full token) into a Redis Key-Value store.
   - We set the Redis Key's Time-To-Live (TTL) to equal the time remaining until the token's `exp`. Once it naturally expires, it automatically drops out of Redis, saving memory.
   ```typescript
   const timeRemaining = payload.exp - Math.floor(Date.now() / 1000);
   if (timeRemaining > 0) {
     await redis.setex(`blacklist:${tokenSignature}`, timeRemaining, 'revoked');
   }
   ```
3. **Revoke Refresh Token:** The client optionally sends the refresh token during logout. The system hashes it, finds it in the database, and sets `revokedAt = NOW()`.
4. **Audit Logging:** An audit event `LOGOUT_SUCCESS` is written.

### Global Logout
**Endpoint:** `POST /api/v1/auth/logout-all`
This endpoint iterates through all active `refreshToken` records for the authenticated `userId`, marks them all as revoked, and clears relevant Redis caches. Useful if a user's device is stolen.

---

## 6. Organization Switching

Users who are members of multiple organizations (e.g., an external Consultant, or a Platform Super Admin) can switch contexts without requiring re-authentication via password/OTP.

**Endpoint:** `POST /api/v1/auth/switch-organization`
**Payload:** `{ "targetOrganizationId": "uuid-of-target-org" }`

**Process logic:**
1. Request arrives authenticated with an Access Token for `Org A`.
2. Backend verifies the user exists and is `ACTIVE` in `targetOrganizationId` (`Org B`).
3. Backend generates a *new* Access Token with `org: "Org B"`.
4. Backend generates a *new* Refresh Token bound to `Org B`.
5. The previous Refresh Token for `Org A` is *left active* (unless explicitly revoked by client preference) to allow multi-tab usage where one tab is in Org A and another is in Org B. However, the client application typically discards the Org A tokens.

---

## 7. Device Binding and Trust Lifecycle

In a construction environment, preventing buddy-punching via device swapping is critical. For mobile attendance (Worker and Supervisor personas), authentication includes Device Binding.

### Registration on Login
On the first login from a mobile device, the app payload includes a `deviceFingerprint` object:
```json
{
  "identifier": "worker_mobile",
  "otp": "123456",
  "deviceFingerprint": {
    "hardwareId": "a1b2c3d4-e5f6...",
    "platform": "ANDROID",
    "osVersion": "14.0",
    "appVersion": "1.2.0",
    "model": "Samsung SM-G991B"
  }
}
```

### Device Trust Lifecycle
The system tracks devices in a dedicated `UserDevice` table.
- `PENDING`: Initial state upon first login. Depending on site policy, the user might be allowed to view their profile but cannot mark attendance.
- `TRUSTED`: Approved by a Supervisor/Admin. The device is now definitively bound to the worker.
- `BLOCKED`: The device is flagged (e.g., reported lost).

### Anomaly Detection
The authentication and attendance engines cross-reference device usage.
If **Worker A** checks in from `Device_XYZ` at 08:00 AM, and **Worker B** logs in and checks in from `Device_XYZ` at 08:05 AM:
- The system flags a `DEVICE_ANOMALY` exception.
- The check-in is recorded but marked `REVIEW_REQUIRED`.
- The Site Manager is alerted to physically verify the workers.

---

## 8. MFA Readiness Architecture

The architecture supports Multi-Factor Authentication (MFA) natively, preparing for stricter compliance requirements or admin-level security policies.

- **Primary Method:** Time-based One-Time Password (TOTP) via Authenticator apps (Google Auth, Authy).
- **Fallback Method:** SMS OTP.

### MFA Flow

```mermaid
sequenceDiagram
    participant U as User
    participant A as Auth API
    participant D as DB

    U->>A: POST /login (credentials)
    A->>D: Check credentials & MFA Policy
    
    alt MFA Enabled
        A-->>U: 202 Accepted { mfaRequired: true, tempToken: "xyz" }
        U->>A: POST /mfa/verify { tempToken, code: "123456" }
        A->>A: Verify TOTP against stored secret
        A-->>U: 200 OK { accessToken, refreshToken }
    end
```

### MFA Configuration
MFA policies are defined at the **Organization Level** and applied to **Roles**:
- Example Policy 1: `REQUIRE_MFA` for roles `['OWNER', 'PAYROLL_ADMIN']`.
- Example Policy 2: `OPTIONAL_MFA` for roles `['HR_MANAGER']`.
- Example Policy 3: `DISABLED` for role `['WORKER']` (Workers use SMS OTP for primary auth, so TOTP MFA is impractical).

---

## 9. Password Management

Standard secure password lifecycle endpoints for office staff.

- `POST /api/v1/auth/forgot-password`: 
  Accepts email. Generates a secure, 15-minute token, stores it in Redis (`reset:token:<hash>`), and dispatches an email via the Notification Engine.
- `POST /api/v1/auth/reset-password`: 
  Accepts the token and a new password. Validates token existence in Redis. Updates user record. Deletes token from Redis to prevent reuse.
- `POST /api/v1/auth/change-password`: 
  Requires the user to be authenticated. Accepts `currentPassword` and `newPassword`. Validates `currentPassword` against the DB hash before applying the change.

**Security Standards:**
- Passwords hashed using `bcrypt` with a cost factor of `12`.
- Minimum length: 8 characters.
- Requires at least one uppercase, one lowercase, one number, and one special character.
- Zod schema validation applied at the controller layer to enforce complexity before hitting the service layer.

---

## 10. Mobile OTP Login

Workers in the construction sector often lack email addresses. Their primary identifier is their mobile number.

**Endpoints:**
- `POST /api/v1/auth/otp/request`
  - Payload: `{ mobileNumber: "+919876543210" }`
  - Behavior: Generates a 6-digit cryptographic OTP. Caches in Redis against `otp:request:+919876543210` with a 5-minute TTL. Dispatches SMS.
- `POST /api/v1/auth/otp/verify`
  - Payload: `{ mobileNumber: "+919876543210", otp: "458291", deviceMetadata: {...} }`
  - Behavior: Validates OTP against Redis. On success, deletes OTP from Redis to prevent reuse. Generates standard JWT/Refresh pair.

**Security Constraints for OTP:**
- **Expiry:** 5 minutes.
- **Max Attempts:** 3 failed validation attempts delete the OTP from Redis, forcing the user to request a new one.
- **Rate Limiting:** Maximum 1 OTP request per minute per mobile number, and max 5 requests per hour.

---

## 11. Session Management

Users and administrators have full visibility into active sessions.

- `GET /api/v1/auth/sessions`: 
  Queries the `RefreshToken` table for the current user. Returns a list mapping each session to its `userAgent`, `ipAddress`, `deviceId`, and `issuedAt`.
- `DELETE /api/v1/auth/sessions/:id`: 
  Revokes a specific session. Useful for a user logging out remotely from a forgotten device.

---

## 12. Global Security Measures

- **Rate Limiting:** 
  - Implementation via Redis-backed rate limiters (e.g., `nestjs-throttler`).
  - 5 failed login attempts trigger a 15-minute lockout for the account.
  - IP-based limits: 100 requests per minute per IP for all `/api/v1/auth/*` endpoints to thwart brute-force and dictionary attacks.
- **Stateless Tokens:** Access tokens are never stored server-side. The blacklist is only populated on explicit revocation.
- **CORS Headers:** Explicitly configured allowed origins per environment. No wildcard `*` allowed in production.
- **Audit Logging:** Every authentication event (`LOGIN_SUCCESS`, `LOGIN_FAILED`, `LOGOUT`, `PASSWORD_CHANGED`, `MFA_SETUP`) is recorded in the central `AuditLog` table with the actor's ID, IP, and timestamp.

---

## 13. Auth Guard Implementation

Below is the concrete TypeScript implementation pattern for the NestJS Auth Guard. This guard enforces token validity, checks the revocation blacklist, and injects the context necessary for [ADR-005] multi-tenant isolation.

```typescript
import { 
  Injectable, 
  CanActivate, 
  ExecutionContext, 
  UnauthorizedException 
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { RedisService } from '../redis/redis.service';
import { Request } from 'express';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from './decorators/public.decorator';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private jwtService: JwtService,
    private redisService: RedisService,
    private reflector: Reflector
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // 1. Allow public endpoints (e.g., /login) bypass
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractTokenFromHeader(request);
    
    if (!token) {
      throw new UnauthorizedException({
        code: 'AUTH_TOKEN_MISSING',
        message: 'No authorization token provided'
      });
    }

    // 2. Validate Token Signature locally (Stateless verification)
    let payload: AccessTokenPayload;
    try {
      payload = await this.jwtService.verifyAsync<AccessTokenPayload>(token);
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new UnauthorizedException({ code: 'AUTH_TOKEN_EXPIRED', message: 'Token has expired' });
      }
      throw new UnauthorizedException({ code: 'AUTH_TOKEN_INVALID', message: 'Invalid token' });
    }

    // 3. Fast Revocation Check (Redis Blacklist)
    // Extract token signature for smaller redis footprint
    const tokenSignature = token.split('.')[2];
    const isBlacklisted = await this.redisService.get(`blacklist:token:${tokenSignature}`);
    
    if (isBlacklisted) {
      throw new UnauthorizedException({
        code: 'AUTH_TOKEN_REVOKED',
        message: 'This session has been terminated'
      });
    }

    // 4. Inject Context into Request
    // This is strictly relied upon by the Prisma Middleware to enforce Tenant Isolation (ADR-005)
    request['user'] = {
      id: payload.sub,
      organizationId: payload.org,
      roles: payload.roles,
      deviceId: payload.deviceId
    };
    
    return true;
  }

  private extractTokenFromHeader(request: Request): string | undefined {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined;
  }
}
```

### Context Propagation to Database
Once the `JwtAuthGuard` injects `request['user']`, NestJS interceptors or AsyncLocalStorage mechanisms capture this `organizationId`. The Prisma Client extension uses this to automatically append `WHERE organization_id = current_org_id` to every query, satisfying the absolute multi-tenant requirement.

---

## 14. API Endpoints Summary Table

| Method | Path | Auth Req | Payload Highlights | Description |
|---|---|---|---|---|
| POST | `/api/v1/auth/login` | No | `email`, `password`, `deviceId?` | Standard credential authentication |
| POST | `/api/v1/auth/otp/request`| No | `mobile` | Request SMS OTP for worker login |
| POST | `/api/v1/auth/otp/verify` | No | `mobile`, `otp`, `deviceId` | Verify SMS OTP and return tokens |
| POST | `/api/v1/auth/refresh` | No | `refreshToken` | Exchange valid refresh token for new pair |
| POST | `/api/v1/auth/logout` | Yes | - | Revoke current session (adds JWT to blacklist) |
| POST | `/api/v1/auth/logout-all` | Yes | - | Revoke all sessions for the current user |
| POST | `/api/v1/auth/switch-org` | Yes | `targetOrganizationId` | Issue new tokens for a different organization |
| POST | `/api/v1/auth/forgot-password`| No | `email` | Request password reset link |
| POST | `/api/v1/auth/reset-password` | No | `token`, `newPassword` | Submit new password with reset token |
| POST | `/api/v1/auth/change-password`| Yes | `currentPassword`, `newPassword` | Update password for authenticated user |
| GET | `/api/v1/auth/sessions` | Yes | - | List active sessions/devices for user |
| DELETE| `/api/v1/auth/sessions/:id` | Yes | - | Terminate a specific session |
| POST | `/api/v1/auth/mfa/setup` | Yes | - | Initiate TOTP MFA setup (returns QR code) |
| POST | `/api/v1/auth/mfa/verify` | Semi | `tempToken`, `code` | Verify TOTP code during login or setup |

---

## 15. Error Codes Dictionary

The frontend relies on these standardized error codes to render appropriate UX (e.g., redirecting to a login screen, showing an inline field error, or displaying a device-blocked modal).

- `AUTH_INVALID_CREDENTIALS`: Email/password mismatch or user not found. (No distinction provided to client to prevent user enumeration).
- `AUTH_ACCOUNT_LOCKED`: Account temporarily locked due to exceeding maximum failed login attempts.
- `AUTH_ACCOUNT_SUSPENDED`: User account has been deactivated by an organization administrator.
- `AUTH_TOKEN_EXPIRED`: Access token TTL has expired. Client should seamlessly attempt `/api/v1/auth/refresh`.
- `AUTH_TOKEN_INVALID`: JWT malformed or signature validation failed.
- `AUTH_TOKEN_REVOKED`: Access token found in Redis blacklist (e.g., user logged out in another tab).
- `AUTH_REFRESH_TOKEN_REUSE`: Replay attack detected. Attempt to use a previously rotated refresh token. Triggers total session wipe.
- `AUTH_DEVICE_BLOCKED`: Login attempted from a device explicitly marked as `BLOCKED` by a Site Manager or Admin.
- `AUTH_MFA_REQUIRED`: Initial credential check succeeded, but TOTP verification is pending.
- `AUTH_OTP_EXPIRED`: The submitted 6-digit OTP exceeded the 5-minute TTL.
- `AUTH_OTP_MAX_ATTEMPTS`: Too many failed OTP attempts for the current payload. User must request a new OTP.
- `AUTH_RATE_LIMITED`: Endpoint rate limit exceeded (`429 Too Many Requests`). Client must apply exponential backoff.
