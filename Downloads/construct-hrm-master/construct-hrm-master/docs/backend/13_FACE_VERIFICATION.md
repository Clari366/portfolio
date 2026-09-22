# Face Verification Architecture

This document defines the backend architecture for the Face Verification module in the Construction Workforce HRM SaaS product. It adheres to the multi-tenant rules, server-authoritative calculations, and biometric data privacy constraints defined in the product's architectural guidelines and statutory compliance rules.

## 1. Architecture Overview

The Face Verification module is designed to confirm an employee's identity during critical workforce events, most notably attendance check-in and check-out. 

### Core Architectural Principles
1. **1:1 Verification, Not 1:N Identification:** The system explicitly uses 1:1 face verification. The employee claims an identity (e.g., via their employee ID when they enter the geo-fence or scan an NFC badge), and the face image is used solely to verify that claim. We do not use 1:N facial recognition to search for a face in a database of all employees.
2. **Provider-Agnostic Design:** The backend interacts with face verification capabilities entirely through an abstract `FaceVerificationProvider` interface. The implementation (e.g., AWS Rekognition, Azure Face API, or a custom local model) is interchangeable and injected at runtime.
3. **No Biometric Templates in App DB:** The application database **NEVER** stores biometric templates, mathematical face representations, or raw face images. The system only stores an opaque, encrypted `enrollment_ref` returned by the provider. The actual templates reside securely within the provider's dedicated biometric storage, which must comply with local regulations (e.g., DPDP).
4. **Server-Side Validation:** All verification decisions, confidence thresholds, and liveness checks are evaluated on the server. The mobile client simply captures the image and transmits it; it cannot assert that verification was successful.
5. **Privacy by Design:** Biometric operations are strictly gated by documented consent, retention policies, and robust encryption, aligning with the India DPDP Act and other relevant privacy frameworks.

---

## 2. FaceVerificationProvider Interface

The core abstraction is the `FaceVerificationProvider`. All business logic (enrollment, attendance) depends on this interface, not on any specific vendor SDK.

### Interface Definition

```typescript
/**
 * Core interface for face verification providers.
 * All implementations must adhere to this contract to ensure
 * vendor-agnostic face verification operations.
 */
export interface FaceVerificationProvider {
  /**
   * Enrolls a new face for an employee.
   * Transmits the image to the provider, which generates a template
   * and returns an opaque reference.
   */
  enroll(input: {
    employeeId: string;
    organizationId: string;
    faceImage: Buffer;
    metadata?: Record<string, unknown>;
  }): Promise<EnrollmentResult>;
  
  /**
   * Verifies a face image against an existing enrollment.
   */
  verify(input: {
    employeeId: string;
    organizationId: string;
    faceImage: Buffer;
    livenessCheck?: boolean;
  }): Promise<VerificationResult>;
  
  /**
   * Performs an isolated liveness check on an image.
   * Used when liveness is required independently of verification,
   * or as a pre-check.
   */
  checkLiveness(input: {
    faceImage: Buffer;
    metadata?: Record<string, unknown>;
  }): Promise<LivenessResult>;
  
  /**
   * Removes the biometric template from the provider's system.
   */
  remove(input: {
    employeeId: string;
    organizationId: string;
  }): Promise<void>;
  
  /**
   * Retrieves the current enrollment status from the provider.
   */
  getStatus(input: {
    employeeId: string;
    organizationId: string;
  }): Promise<EnrollmentStatus>;
}
```

### Result Types

```typescript
export interface EnrollmentResult {
  success: boolean;
  /**
   * An opaque reference provided by the vendor.
   * This is NOT the biometric template itself, but a pointer (e.g., an external ID).
   */
  enrollmentRef: string;
  qualityScore?: number;
  errorCode?: string;
  errorMessage?: string;
}

export interface VerificationResult {
  matched: boolean;
  /**
   * The confidence of the match, from 0.0 to 1.0.
   */
  confidenceScore: number; 
  livenessResult?: LivenessResult;
  processingTimeMs: number;
  errorCode?: string;
}

export interface LivenessResult {
  isLive: boolean;
  confidenceScore: number;
  method: 'PASSIVE' | 'ACTIVE';
  errorCode?: string;
}

export enum EnrollmentStatus {
  NOT_ENROLLED = 'NOT_ENROLLED',
  ENROLLED = 'ENROLLED',
  PENDING_QUALITY_CHECK = 'PENDING_QUALITY_CHECK',
  FAILED = 'FAILED',
  DISABLED = 'DISABLED',
  REVOKED = 'REVOKED'
}
```

---

## 3. Database Model

The application maintains the state of the employee's enrollment in the `employee_face_enrollments` table. This table sits within the multi-tenant PostgreSQL schema.

### Table: `employee_face_enrollments`

| Column Name | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | PRIMARY KEY, DEFAULT gen_random_uuid() | Unique identifier for the enrollment record. |
| `organization_id` | `UUID` | NOT NULL, FK to `organizations` | Tenant isolation key. |
| `employee_id` | `UUID` | NOT NULL, FK to `employees` | The employee this enrollment belongs to. |
| `enrollment_ref` | `VARCHAR(512)` | NOT NULL | **Encrypted** opaque reference provided by the biometric provider. |
| `provider_name` | `VARCHAR(50)` | NOT NULL | Identifier of the provider used (e.g., `aws_rekognition`, `azure_face`, `custom`). |
| `status` | `VARCHAR(30)` | NOT NULL | Current status (`NOT_ENROLLED`, `ENROLLED`, `PENDING_QUALITY_CHECK`, `FAILED`, `DISABLED`, `REVOKED`). |
| `quality_score` | `DECIMAL(5,2)` | NULL | Initial quality score at time of enrollment, if provided. |
| `enrolled_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT NOW() | Timestamp of successful enrollment. |
| `enrolled_by` | `UUID` | NOT NULL, FK to `users` | User ID who facilitated or approved the enrollment (for audit). |
| `last_verified_at` | `TIMESTAMPTZ` | NULL | Timestamp of the last successful verification. |
| `verification_count` | `INTEGER` | NOT NULL, DEFAULT 0 | Total number of successful verifications. |
| `failure_count` | `INTEGER` | NOT NULL, DEFAULT 0 | Consecutive failures since the last success. Resets to 0 on success. |
| `disabled_at` | `TIMESTAMPTZ` | NULL | Timestamp when the enrollment was disabled. |
| `disabled_by` | `UUID` | NULL, FK to `users` | User ID who disabled the enrollment (if manual). |
| `disable_reason` | `TEXT` | NULL | Reason for disabling (e.g., "Max failures reached", "Admin requested"). |
| `re_enrollment_count`| `INTEGER` | NOT NULL, DEFAULT 0 | Number of times the employee has been re-enrolled. |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT NOW() | Record creation timestamp. |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT NOW() | Record update timestamp. |

#### Database Level Constraints
- Unique index on `(organization_id, employee_id)` where `status = 'ENROLLED'`. An employee can have at most one active enrollment at a time.
- Row-Level Security (RLS) is applied on `organization_id`.

---

## 4. Enrollment Lifecycle

The enrollment process is highly controlled. Employees cannot arbitrarily change their face data without oversight, as it is tied to compliance and payroll integrity.

### State Diagram

```mermaid
stateDiagram-v2
    [*] --> NOT_ENROLLED
    
    NOT_ENROLLED --> PENDING_QUALITY_CHECK : enroll request
    
    PENDING_QUALITY_CHECK --> ENROLLED : quality OK
    PENDING_QUALITY_CHECK --> FAILED : quality fail
    
    FAILED --> PENDING_QUALITY_CHECK : retry
    
    ENROLLED --> DISABLED : admin disable
    ENROLLED --> DISABLED : too many failures (auto)
    DISABLED --> ENROLLED : admin re-enable
    
    ENROLLED --> REVOKED : admin revoke
    REVOKED --> PENDING_QUALITY_CHECK : re-enroll
    
    ENROLLED --> PENDING_QUALITY_CHECK : re-enroll (quality degradation)
```

### Detailed Enrollment Steps

1. **Initiation:** HR, Site Admin, or the worker (if self-service onboarding is enabled for the site) initiates the enrollment process. The backend verifies that the requisite privacy consent has been recorded.
2. **Capture:** The client device captures the face image. Depending on the provider, multiple angles may be required.
3. **Transmission & Quality Check:** The image is transmitted to the backend over HTTPS. The backend calls `FaceVerificationProvider.enroll()`.
4. **Provider Processing:** The provider analyzes the image. If the image is blurry, poorly lit, or contains multiple faces, it returns a failure. If successful, it stores the template internally and returns an `enrollmentRef`.
5. **Persistence:** The backend encrypts the `enrollmentRef` using AES-256 (column-level encryption) and stores it in `employee_face_enrollments` along with metadata.
6. **State Update:** The status is updated to `ENROLLED`.
7. **Audit:** A `FACE_ENROLL` event is written to the audit log.

---

## 5. Verification Lifecycle

Face verification primarily occurs during the attendance check-in and check-out workflows.

### Sequence Diagram

```mermaid
sequenceDiagram
    participant Mobile as Client App
    participant Attendance as Attendance Engine
    participant FaceMod as Face Verification Module
    participant DB as App Database
    participant Provider as Face Verification Provider

    Mobile->>Attendance: POST /attendance/check-in (empId, location, faceImage)
    
    Attendance->>DB: Check Site Policy
    DB-->>Attendance: Face Auth Required = TRUE
    
    Attendance->>FaceMod: verify(empId, faceImage, liveness=true)
    
    FaceMod->>DB: GET employee_face_enrollments (empId)
    DB-->>FaceMod: encrypted_ref, provider_name
    
    FaceMod->>FaceMod: Decrypt enrollment_ref
    
    FaceMod->>Provider: verify(enrollment_ref, faceImage, liveness)
    Provider-->>FaceMod: VerificationResult (match: true, conf: 0.98)
    
    FaceMod->>DB: Update last_verified_at, reset failure_count
    DB-->>FaceMod: OK
    
    FaceMod-->>Attendance: Verification Success
    
    Attendance->>DB: Insert AttendanceEvent (..., face_confidence_score=0.98)
    DB-->>Attendance: OK
    
    Attendance-->>Mobile: Check-in Successful
```

### Verification Integration with Attendance
1. **Policy Evaluation:** The Attendance engine evaluates the Site and Zone policies to determine if face verification is required.
2. **Execution:** If required, the Attendance engine extracts the image from the request and passes it to the Face Verification Module.
3. **Provider Call:** The module retrieves the decrypted `enrollment_ref` and calls the provider.
4. **Success:** If `matched === true` and `confidenceScore >= threshold`:
   - The `verification_count` is incremented.
   - `failure_count` is reset to 0.
   - `last_verified_at` is updated.
   - The `AttendanceEvent` is saved with `face_verification_result = 'SUCCESS'`, saving the confidence score but discarding the image.
5. **Failure:** Handled per Section 6.

---

## 6. Failed Verification Handling

Failures are expected due to lighting, dirt, or user error. The system uses a graduated response to failures to prevent lockouts while maintaining security.

1. **Immediate Retry (1st/2nd Failure):**
   - The `failure_count` on the enrollment record is incremented.
   - The attendance event creation is aborted, and a `400 Bad Request` (with a specific `FACE_VERIFICATION_FAILED` code) is returned.
   - The mobile app prompts the user to try again (up to 3 attempts per session).

2. **Session Lockout & Exception Creation (3rd Consecutive Failure):**
   - If the user fails 3 times during a single check-in attempt, a `FACE_FAILURE` attendance exception is generated.
   - The check-in is temporarily blocked.
   - The system allows for a **Supervisor-Assisted Check-In**. A supervisor can authenticate with their own credentials to override the failure and force the check-in (recorded as `SUPERVISOR_VERIFIED`).

3. **Auto-Disable (N Consecutive Failures):**
   - If the `failure_count` across multiple independent sessions reaches a configured threshold (e.g., 5), the enrollment `status` is automatically changed to `DISABLED`.
   - `disable_reason` is set to "Max consecutive failures exceeded".
   - An alert is sent to HR/Admin.
   - The employee must undergo Re-Enrollment (Section 8) or manual admin re-enablement.

---

## 7. Liveness Detection

Spoofing (e.g., presenting a printed photo or a tablet screen to the camera) is a primary attack vector.

- **PASSIVE Liveness:** Analyzed from a single 2D image (e.g., analyzing texture, screen reflection, depth artifacts). Provider handles this entirely.
- **ACTIVE Liveness:** Requires user interaction (e.g., blink, smile, turn head). Usually requires the mobile app to capture a short video or sequence of frames. 
- **Configuration:** Liveness checking can be toggled at the Organization or Site level (`liveness_required = boolean`).
- **Failure:** If liveness fails, the verification fails immediately, regardless of facial match. The `AttendanceEvent` (if recorded as an exception) will explicitly mark `liveness_result = FAILED`.

---

## 8. Re-Enrollment

Re-enrollment is necessary when an employee's appearance changes drastically, biometric quality degrades, or the organization migrates to a new provider.

### Triggers
- **Admin Request:** An administrator manually flags an employee for re-enrollment.
- **Auto-Disable:** After exceeding max failures.
- **Provider Migration:** A tenant switches from AWS to Azure, requiring new templates.

### Process
1. The current enrollment's status is changed to `REVOKED`. The `FaceVerificationProvider.remove()` method is called to purge the template from the old provider.
2. A new enrollment record is created, starting in `NOT_ENROLLED` or `PENDING_QUALITY_CHECK`.
3. The `re_enrollment_count` is incremented.
4. A `FACE_REENROLL` audit event is logged, capturing the `who`, `when`, and `reason`.

---

## 9. Provider Abstraction Pattern

The backend utilizes NestJS's robust dependency injection to manage the provider abstraction.

### Module Registration

```typescript
// face-verification.module.ts
import { Module, DynamicModule } from '@nestjs/common';
import { FaceVerificationService } from './face-verification.service';
import { AwsRekognitionProvider } from './providers/aws-rekognition.provider';
import { AzureFaceProvider } from './providers/azure-face.provider';
import { MockFaceProvider } from './providers/mock-face.provider';

@Module({})
export class FaceVerificationModule {
  static register(config: FaceVerificationConfig): DynamicModule {
    let providerClass;
    
    switch (config.providerType) {
      case 'aws':
        providerClass = AwsRekognitionProvider;
        break;
      case 'azure':
        providerClass = AzureFaceProvider;
        break;
      case 'mock':
        providerClass = MockFaceProvider;
        break;
      default:
        throw new Error(`Unsupported face provider: ${config.providerType}`);
    }

    return {
      module: FaceVerificationModule,
      providers: [
        {
          provide: 'FACE_VERIFICATION_PROVIDER',
          useClass: providerClass,
        },
        FaceVerificationService,
      ],
      exports: [FaceVerificationService],
    };
  }
}
```

The `FaceVerificationService` wraps the injected provider, handling the database updates, audit logging, and encryption of the `enrollment_ref`.

---

## 10. Biometric Data Privacy (DPDP Compliance)

Compliance with the Digital Personal Data Protection (DPDP) Act of India is mandatory. Biometric data is classified as sensitive personal data.

1. **No Raw Data Storage:** The app database explicitly prohibits storing raw face images or generated biometric templates. Images are streamed to the provider in memory and immediately garbage collected.
2. **Encryption at Rest:** The `enrollment_ref` stored in PostgreSQL is encrypted using AES-256-GCM. The encryption key is managed securely (e.g., via AWS KMS or Azure Key Vault) and rotated periodically.
3. **Data Principal Rights:**
   - **Notice & Consent:** Enrollment cannot proceed unless a valid `CONSENT_RECORD` exists for the employee, acknowledging the purpose of face collection.
   - **Right to Erasure:** If an employee requests data deletion, or upon offboarding, the `FaceVerificationProvider.remove()` API must be called, and the local `employee_face_enrollments` record hard-deleted or irrevocably anonymized.
4. **Retention:** An automated cron job permanently deletes face enrollments for employees who have been offboarded for more than `N` days (configurable per tenant, default 30 days).
5. **No Export:** No administrative role has the permission to view or export the `enrollment_ref`. It is purely an internal system connector.

---

## 11. Audit Requirements

A tamper-evident audit log must record all biometric lifecycle events. These logs must include `organization_id`, `actor_id` (who performed the action), `employee_id` (the subject), and a timestamp.

- **FACE_ENROLL:** Logged on successful enrollment. Contains provider name and quality score.
- **FACE_VERIFY:** Logged on every verification attempt (called by attendance). Includes match result and confidence score. **Never** includes the image.
- **FACE_REENROLL:** Logged when re-enrollment is triggered. Includes the reason provided.
- **FACE_DISABLE:** Logged when an enrollment is disabled (auto or manual).
- **FACE_REVOKE:** Logged when an enrollment is permanently revoked.

---

## 12. Fallback Attendance Procedure

Facial verification is an external dependency and is subject to network partitions, provider outages, or degraded camera performance. The system must degrade gracefully.

1. **Provider Outage:** 
   - If the provider API times out or returns a 5xx error, the backend throws a `FACE_PROVIDER_UNAVAILABLE` error.
   - If the Organization's configuration allows `fallback_on_outage = true`, the mobile app is instructed to submit a GPS-only check-in.
   - The resulting `AttendanceEvent` is flagged with a `FACE_PROVIDER_UNAVAILABLE` exception, requiring supervisor review, but the worker is allowed to start their shift.

2. **Supervisor-Assisted Check-In:**
   - As mentioned in Section 6, supervisors can bypass face verification for workers struggling with the system. The supervisor's own JWT token is used to authorize a `SUPERVISOR_VERIFIED` check-in.

3. **Admin Override:**
   - Payroll admins can manually approve unverified attendance events in the web dashboard at the end of the pay period.

---

## 13. API Endpoints

The Face Verification module exposes the following REST API endpoints (OpenAPI 3.x). Note that `verify` is generally called internally by the Attendance Module, but may be exposed for specific test/kiosk apps.

| Method | Route | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/face/enroll` | Initiates enrollment. Requires `multipart/form-data` with the image and `employeeId`. | Admin/HR |
| `POST` | `/api/v1/face/verify` | Verifies identity. Internal/Kiosk use. Requires `multipart/form-data`. | System/Kiosk |
| `GET` | `/api/v1/face/status/:employeeId` | Retrieves current enrollment status. | Admin/HR/Self |
| `POST` | `/api/v1/face/disable/:employeeId` | Manually disables an enrollment. Requires reason. | Admin/HR |
| `POST` | `/api/v1/face/enable/:employeeId` | Re-enables a disabled enrollment. | Admin/HR |
| `POST` | `/api/v1/face/re-enroll/:employeeId` | Triggers the re-enrollment workflow. | Admin/HR |
| `DELETE` | `/api/v1/face/:employeeId` | Revokes and permanently deletes provider data. | Admin/HR |

### Example Payload: POST /api/v1/face/enroll
**Headers:** `Content-Type: multipart/form-data`
**Body:**
- `employeeId`: UUID
- `image`: File (jpeg/png, max 5MB)
- `metadata`: JSON string (optional)

---

## 14. Error Codes

Standardized error codes ensure the client applications can display appropriate localized messaging.

| Error Code | HTTP Status | Description |
| :--- | :--- | :--- |
| `FACE_NOT_ENROLLED` | 400 | The employee does not have an active enrollment. |
| `FACE_ENROLLMENT_FAILED` | 422 | The provider rejected the enrollment (e.g., poor image quality). |
| `FACE_VERIFICATION_FAILED` | 401 | The face did not match the enrolled template. |
| `FACE_LIVENESS_FAILED` | 401 | The liveness check failed (potential spoofing detected). |
| `FACE_DISABLED` | 403 | The enrollment is disabled due to max failures or admin action. |
| `FACE_REVOKED` | 403 | The enrollment was revoked. Re-enrollment required. |
| `FACE_MAX_RETRIES` | 429 | Exceeded the maximum allowed verification retries for this session. |
| `FACE_PROVIDER_ERROR` | 502 | The upstream biometric provider returned an unexpected error. |
| `FACE_PROVIDER_UNAVAILABLE` | 503 | The upstream provider timed out or is down. |
| `FACE_QUALITY_TOO_LOW` | 422 | Image quality (blur, lighting) is insufficient for processing. |
| `FACE_CONSENT_REQUIRED` | 403 | DPDP consent has not been recorded for this employee. |

---
**End of Document**
