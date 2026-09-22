# 23. Notification Engine Specification

## 1. Architecture Overview

The Notification Engine is an event-driven subsystem designed to completely decouple core business logic from communication delivery. In a construction HRM environment, workers, supervisors, and admins need timely updates across various channels (SMS for workers, Push/In-App for supervisors, Email for admins, WhatsApp for V2). However, business domains (e.g., Attendance Engine, Leave Engine) must not be responsible for formatting messages, handling API rate limits, or knowing user preferences.

### 1.1 Core Principles
1. **Decoupled Emission**: Domain engines emit typed events (e.g., `attendance.missing_checkout`) into a NestJS `EventEmitter` or internal message bus and immediately continue processing. They do not block on notification delivery.
2. **Preference-Aware Routing**: The Notification Engine listens to these events, resolves the target user(s), and checks their specific `NotificationPreference` to determine *if* they want the alert and *where* (which channel).
3. **Template-Driven**: Hardcoded strings are forbidden. Every notification uses a `NotificationTemplate` resolved by event type and user language code, ensuring workers receive messages in their native language (e.g., Hindi, Tamil, Telugu).
4. **Queue-Based Dispatch**: Delivery is offloaded to a persistent queue (BullMQ backed by Redis) to handle provider API failures, retries, rate limiting, and batching without impacting the main API servers.
5. **Provider Agnostic**: The engine interfaces with channels (SMS, Email, WhatsApp) via abstract provider interfaces. We do not hardcode Twilio or MSG91 deeply into the engine; they are just adapter implementations.

## 2. Data Model

The Notification Engine requires three primary tables to manage its state, rules, and history. All tables follow the multi-tenant architecture rule (`organization_id` based isolation).

### 2.1 NotificationTemplate
Defines the content and parameters for a specific event.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PRIMARY KEY | Unique identifier for the template. |
| `organization_id` | UUID | NULLABLE, FK | The tenant. If NULL, this is a system default template. |
| `event_name` | VARCHAR | NOT NULL | The domain event, e.g., `leave.requested`. |
| `channel` | ENUM | NOT NULL | `EMAIL`, `SMS`, `PUSH`, `IN_APP`, `WHATSAPP`. |
| `subject` | VARCHAR | NULLABLE | The subject line (for Email or Push title). |
| `body` | TEXT | NOT NULL | The message body, using Handlebars `{{}}` syntax. |
| `language_code` | VARCHAR | DEFAULT 'en' | ISO 639-1 code (e.g., 'en', 'hi', 'ta'). |
| `provider_template_id` | VARCHAR | NULLABLE | DLT Template ID for Indian SMS, or Meta HSM ID. |
| `is_active` | BOOLEAN | DEFAULT TRUE | Whether this template is currently active. |
| `created_at` | TIMESTAMP | | |
| `updated_at` | TIMESTAMP | | |

*Architectural Note: When resolving a template, the engine first searches for a tenant-specific template matching the event, channel, and language. If none is found, it falls back to the system default (`organization_id IS NULL`).*

### 2.2 NotificationPreference
Stores user-level opt-ins and Do Not Disturb (DND) settings.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PRIMARY KEY | Unique identifier. |
| `user_id` | UUID | NOT NULL, FK | The user these preferences apply to. |
| `event_category` | ENUM | NOT NULL | `ATTENDANCE`, `LEAVE`, `PAYROLL`, `APPROVALS`, `ROSTER`, `SYSTEM`. |
| `email_enabled` | BOOLEAN | DEFAULT TRUE | User opted into email for this category. |
| `push_enabled` | BOOLEAN | DEFAULT TRUE | User opted into push for this category. |
| `sms_enabled` | BOOLEAN | DEFAULT FALSE | User opted into SMS (usually restricted due to cost). |
| `whatsapp_enabled`| BOOLEAN | DEFAULT FALSE | User opted into WhatsApp (V2). |
| `digest_enabled` | BOOLEAN | DEFAULT FALSE | True if user prefers grouped daily summaries. |
| `do_not_disturb_start` | TIME | NULLABLE | E.g., `20:00:00`. Local time based on user timezone. |
| `do_not_disturb_end` | TIME | NULLABLE | E.g., `08:00:00`. Local time based on user timezone. |
| `created_at` | TIMESTAMP | | |
| `updated_at` | TIMESTAMP | | |

### 2.3 NotificationLog
The source of truth for all dispatch attempts and statuses.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PRIMARY KEY | Unique identifier. |
| `organization_id` | UUID | NOT NULL, FK | Multi-tenant isolation. |
| `recipient_user_id` | UUID | NULLABLE, FK | The target user (NULL if sent to an external non-user). |
| `recipient_contact` | VARCHAR | NOT NULL | The actual email, phone, or device token used. |
| `event_name` | VARCHAR | NOT NULL | The domain event that triggered this. |
| `channel` | ENUM | NOT NULL | `EMAIL`, `SMS`, `PUSH`, `IN_APP`, `WHATSAPP`. |
| `status` | ENUM | NOT NULL | `PENDING`, `SENT`, `DELIVERED`, `FAILED`, `READ` (for in-app). |
| `priority` | ENUM | DEFAULT 'NORMAL' | `LOW`, `NORMAL`, `HIGH`, `CRITICAL`. |
| `provider_message_id`| VARCHAR | NULLABLE | External ID for delivery receipts. |
| `error_message` | TEXT | NULLABLE | Reason for failure, if any. |
| `payload` | JSONB | NOT NULL | The fully rendered message payload. |
| `created_at` | TIMESTAMP | | When the event occurred. |
| `sent_at` | TIMESTAMP | NULLABLE | When the provider accepted the dispatch. |

---

## 3. Event Catalog

The engine does not hardcode business logic, but it expects a strict taxonomy of events from the domain engines. Each event payload must include `organizationId`, `targetUserId(s)`, and the contextual data needed for rendering.

### 3.1 Approvals Domain (`39_WORKFLOW_ENGINE.md`)
- `approval.assigned`: Sent to the pending approver. (High priority)
- `approval.approved`: Sent to the requester.
- `approval.rejected`: Sent to the requester.
- `approval.returned`: Sent to the requester for modification.
- `approval.escalated`: Sent to the higher-level approver.

### 3.2 Attendance Domain (`13_ATTENDANCE_ENGINE.md`)
- `attendance.missing_checkout`: Sent to worker/supervisor when a shift ends without checkout.
- `attendance.correction_approved`: Sent to worker when their attendance exception is regularized.
- `attendance.late_checkin`: Sent to supervisor (usually batched/digested).

### 3.3 Roster Engine (`12_ROSTER_ENGINE.md`)
- `roster.published`: Sent to workers when next week's schedule is locked.
- `roster.changed`: Sent to workers if their shift changes <48 hours in advance.

### 3.4 Leave Engine (`19_LEAVE_ENGINE.md`)
- `leave.requested`: Sent to the supervisor/approver.
- `leave.approved`: Sent to the worker.
- `leave.rejected`: Sent to the worker.
- `leave.cancelled`: Sent to the supervisor if worker cancels.

### 3.5 Payroll Engine (`21_PAYROLL_ENGINE.md`)
- `payroll.processed`: Sent to the worker indicating payslip is available for viewing.
- `payroll.validation_failed`: Sent to Payroll Admin if run hits errors.

### 3.6 Compliance & Document Management (`27_DOCUMENT_MANAGEMENT.md`)
- `document.expiring`: Triggered via cron 30/15/7 days prior to expiry.
- `document.expired`: Critical alert for non-compliance.

### 3.7 Safety & Training (V2)
- `induction.assigned`: Worker must complete site induction.
- `safety.emergency`: CRITICAL priority. Bypasses DND. Broadcasts to all active site workers.

---

## 4. Message Pipeline

The system utilizes an asynchronous worker model to ensure the API never blocks on slow external network calls to SMS or Email gateways.

### 4.1 Flow Diagram

```mermaid
sequenceDiagram
    participant DomainService as Domain Engine (e.g. LeaveService)
    participant NestEvents as NestJS EventEmitter
    participant NotifService as NotificationService
    participant DB as PostgreSQL
    participant Redis as BullMQ (Redis)
    participant Worker as Notification Worker
    participant Provider as External Provider (SES, FCM, SMS)

    DomainService->>NestEvents: emit('leave.requested', payload)
    Note right of DomainService: Domain continues execution immediately
    NestEvents->>NotifService: Handle event
    NotifService->>DB: Query User NotificationPreference
    NotifService->>DB: Query User Profile (Language)
    alt Preferences disable channel or DND active (and non-critical)
        NotifService->>NotifService: Drop or Schedule for later
    else Preferences allow
        NotifService->>DB: Fetch NotificationTemplate (Language, Tenant/Default)
        NotifService->>NotifService: Render Template (Handlebars)
        NotifService->>DB: Create NotificationLog (status: PENDING)
        NotifService->>Redis: Job.add('dispatch_queue', log.id)
    end
    
    Worker->>Redis: Pick up job
    Worker->>DB: Fetch NotificationLog
    Worker->>Provider: Send Message via API
    alt Success
        Provider-->>Worker: HTTP 200 OK, message_id
        Worker->>DB: Update NotificationLog (status: SENT, provider_message_id)
    else Transient Failure (e.g., 429 Rate Limit)
        Provider-->>Worker: HTTP 429
        Worker->>Redis: Job fails, triggers automatic retry (exponential backoff)
    else Hard Failure (e.g., 400 Bad Number)
        Provider-->>Worker: HTTP 400
        Worker->>DB: Update NotificationLog (status: FAILED, error_message)
    end
```

---

## 5. Template Rendering

Templates are rendered server-side before enqueuing. This ensures the data snapshot represents exactly what the system knew at the time of the event, maintaining the architectural rule of historical accuracy.

### 5.1 Engine Syntax
We use `Handlebars` (or `Mustache`) for safe string interpolation.

Example `leave.requested` Body Template:
```handlebars
Hi {{approverName}},
{{requesterName}} has requested {{leaveType}} from {{startDate}} to {{endDate}} ({{totalDays}} days).
Reason: {{reason}}
Please review in the Approval Center: {{approvalLink}}
```

### 5.2 Multi-Language Resolution
1. Look up the `targetUser` in the `employee_profiles` table.
2. Read their preferred `language_code` (e.g., `hi` for Hindi).
3. Query `NotificationTemplate` where `event_name = 'leave.requested'` AND `language_code = 'hi'`.
4. If missing, fallback to `language_code = 'en'`.

*Example Hindi Template:*
```handlebars
नमस्ते {{requesterName}},
आपका {{leaveType}} का आवेदन ({{startDate}} से {{endDate}}) स्वीकृत हो गया है।
```

---

## 6. Channel Providers

The engine abstracts providers behind standard TypeScript interfaces.

### 6.1 Email Interface
- **Provider**: AWS SES (Simple Email Service) or SendGrid.
- **Constraints**: Requires verified sending domains. Must handle bounces and complaints via SNS webhooks to update `NotificationLog` to `FAILED`.

### 6.2 SMS Interface
- **Provider**: MSG91, Exotel, or Textlocal (Indian context).
- **Constraints**: Telecom Regulatory Authority of India (TRAI) enforces DLT (Distributed Ledger Technology).
  - Every SMS template must be pre-approved by telecom operators and assigned a DLT Template ID.
  - The `NotificationTemplate.provider_template_id` must store this DLT ID.
  - Variables in DLT templates are strictly positional (e.g., `{#var#}`). Our adapter maps Handlebars variables to positional DLT variables.

### 6.3 Push Notifications Interface
- **Provider**: Firebase Cloud Messaging (FCM).
- **Constraints**: Requires maintaining active device tokens in `employee_devices`. The Worker queries the device token right before sending. If FCM returns a `NotRegistered` error, the token is marked invalid in the DB to prevent future failures.

### 6.4 WhatsApp Interface (V2)
- **Provider**: Meta Graph API or BSPs like Gupshup/Karix.
- **Constraints**: Only pre-approved HSM (Highly Structured Message) templates can initiate conversations. 24-hour customer service window applies for free-form replies.

### 6.5 In-App Interface
- **Provider**: Internal Database + WebSocket / Polling.
- **Mechanism**: The log entry is simply saved with `channel = IN_APP`. The client fetches via API. No external provider is called.

---

## 7. Batching and Digest

High-volume events cause notification fatigue (e.g., 20 workers check in late, supervisor gets 20 push notifications at 09:15 AM).

### 7.1 Smart Digest Logic
When an event occurs, if the user's `NotificationPreference` has `digest_enabled = true` for that category:
1. The engine intercepts the event.
2. Instead of enqueuing immediately, it pushes the data payload to a specific Redis list: `digest:{user_id}:{category}:{date}`.
3. A scheduled BullMQ cron job runs every 30 minutes (or end of shift).
4. If the list has > 0 items, it aggregates them.
5. It renders a *Digest Template* (e.g., `attendance.late_digest`).
   - Body: `{{count}} workers checked in late today: {{namesList}}`.
6. Dispatches a single notification.

---

## 8. Do Not Disturb (DND)

Construction has strict shifts, and contacting workers off-shift can be a compliance or union violation in some regions, and is generally bad practice.

### 8.1 DND Evaluation
1. Extract `do_not_disturb_start` and `do_not_disturb_end` from the user's preferences (or fall back to org-wide default based on shift).
2. Get the current local time of the user.
3. If current time falls inside the DND window:
   - Check the event's `priority`.
   - If `priority === 'CRITICAL'` (e.g., `safety.emergency`), **IGNORE DND** and send immediately.
   - Otherwise, calculate the duration until `do_not_disturb_end`.
   - Delay the BullMQ job using the `delay` option: `Queue.add(jobName, data, { delay: msUntilDNDEnds })`.

---

## 9. API Endpoints

The Notification Engine exposes a standard REST API (OpenAPI 3.x) for client consumption and admin configuration.

### 9.1 Client (Mobile/Web) Endpoints

`GET /api/v1/notifications`
- **Purpose**: Fetch in-app notifications for the authenticated user.
- **Query Params**: `page`, `limit`, `unreadOnly`.
- **Response**: Array of `NotificationLog` objects (sanitized).

`POST /api/v1/notifications/:id/read`
- **Purpose**: Mark a specific in-app notification as read.
- **Updates**: `NotificationLog.status = 'READ'`.

`POST /api/v1/notifications/read-all`
- **Purpose**: Mark all unread in-app notifications as read.

`GET /api/v1/notifications/preferences`
- **Purpose**: Fetch current user's opt-ins and DND settings.

`PUT /api/v1/notifications/preferences`
- **Purpose**: Update user preferences.
- **Body Example**:
  ```json
  {
    "event_category": "LEAVE",
    "push_enabled": true,
    "email_enabled": false
  }
  ```

### 9.2 Admin Endpoints (Tenant Super Admin)

`GET /api/v1/admin/notification-templates`
- **Purpose**: List customizable templates for the organization.

`PUT /api/v1/admin/notification-templates/:id`
- **Purpose**: Customize the body of a specific template.
- **Validation**: The backend must validate the Handlebars string against the required variables schema for that event before saving.

---

## 10. Error Handling & Retries

### 10.1 BullMQ Resilience
External providers go down or rate-limit us. The Worker uses BullMQ's built-in backoff:
```typescript
{
  attempts: 5,
  backoff: {
    type: 'exponential',
    delay: 2000 // 2s, 4s, 8s, 16s, 32s
  }
}
```

### 10.2 Idempotency
To prevent double-sending (e.g., if the Worker crashes after sending but before updating the DB):
- The `NotificationLog.id` is passed as an Idempotency Key to providers that support it (like AWS SES and FCM).
- If the provider does not support idempotency, the operation is risky. We favor at-least-once delivery over missing critical alerts, but we monitor duplicate complaints.

### 10.3 Dead Letter Queue (DLQ)
If a job fails all 5 attempts:
1. It is moved to the BullMQ failed list.
2. An event is emitted: `notification.failed.permanent`.
3. A DLQ handler updates `NotificationLog.status = 'FAILED'`.
4. If the failure is due to a hard bounce (invalid email) or unregistered FCM token, the system dispatches a command to the `UserService` to scrub the invalid contact detail, preventing future waste of resources.

## 11. Testing and Simulation
During development and staging, we do not want to spam real phones or emails.
- The `NotificationService` checks an environment variable `NOTIFICATION_MODE`.
- If `NOTIFICATION_MODE=sandbox`, the Worker bypasses the actual provider APIs.
- Instead, it logs the output to stdout or writes it to a mock bucket, and immediately marks the `NotificationLog` as `DELIVERED`. 
- E2E tests can query the `NotificationLog` table to assert that the correct events fired the correct templates to the correct channels.
