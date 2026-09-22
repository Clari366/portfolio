# 21. Contractor Management

## 21.1 Architecture Overview

In the construction industry, a significant portion of the workforce consists of contractor workers rather than direct employees. These workers perform the exact same physical work on-site, use the same geofences, require the same safety checks, and undergo the same face verification processes as direct employees. However, they have a fundamentally different legal, onboarding, and payroll lifecycle. 

The architecture leverages a **polymorphic worker identity pattern**. Rather than building separate systems for tracking direct employee attendance and contractor worker attendance, the operational engines (Attendance, Roster, Shift, Exception) sit downstream of a `WorkAssignment`. The `WorkAssignment` uses a polymorphic reference (`worker_id`, `worker_type`) to link to either an `Employee` or a `ContractorWorker`.

This ensures that:
1. **Core Engines are Agnostic:** The Attendance Engine doesn't need to know *who* the worker works for, only that they have a valid assignment to the site.
2. **Unified Site View:** Project Managers and Supervisors can view their entire site workforce (direct + contractor) through a single interface.
3. **Divergent Financials:** While attendance is unified, the financial outcome diverges. Direct employee attendance feeds into **Payroll**, whereas contractor worker attendance feeds into **Contractor Billing / Labour Costing**.

### High-Level Architecture Diagram

```mermaid
flowchart TD
    subgraph Identity Domain
        EMP[Employee]
        CW[Contractor Worker]
    end

    subgraph Assignment Domain
        WA[Work Assignment]
        WO[Work Order]
        WA -- polymorphic ref --> EMP
        WA -- polymorphic ref --> CW
        WA -- belongs to --> WO
    end

    subgraph Operational Domain
        ATT[Attendance Engine]
        EXC[Exception Engine]
        ROS[Roster Engine]
        
        WA --> ATT
        WA --> EXC
        WA --> ROS
    end

    subgraph Financial Domain
        PAY[Payroll Engine]
        BIL[Contractor Billing Engine]
        
        EMP -- attendance data --> PAY
        CW -- attendance data --> BIL
    end
```

## 21.2 Data Model

The following schemas define the Contractor Management domain. All tables include `organization_id` for multi-tenant isolation, managed via RLS (Row-Level Security).

### 21.2.1 `contractors`

Stores the master record for a subcontractor or vendor firm.

| Column Name | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier for the contractor. |
| `organization_id` | UUID | FK, NOT NULL | Tenant isolation key. |
| `company_name` | VARCHAR(255) | NOT NULL | Registered name of the contractor company. |
| `registration_number` | VARCHAR(100) | | Corporate identification or registration number. |
| `pan_number` | VARCHAR(20) | | Permanent Account Number (Indian taxation). |
| `gst_number` | VARCHAR(20) | | Goods and Services Tax number. |
| `primary_contact_name` | VARCHAR(100) | NOT NULL | Name of the principal contact person. |
| `primary_contact_phone` | VARCHAR(20) | NOT NULL | Phone number of the principal contact. |
| `primary_contact_email` | VARCHAR(255) | | Email address for official communications. |
| `status` | ENUM | NOT NULL | `ACTIVE`, `INACTIVE`, `BLACKLISTED`. Default: `ACTIVE`. |
| `created_at` | TIMESTAMPTZ | NOT NULL | Record creation timestamp. |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Last update timestamp. |

### 21.2.2 `contractor_compliance`

Tracks statutory documents and licenses required by the contractor to operate on site. Crucial for Principal Employer liability protection.

| Column Name | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier. |
| `organization_id` | UUID | FK, NOT NULL | Tenant isolation key. |
| `contractor_id` | UUID | FK, NOT NULL | Links to `contractors`. |
| `document_type` | ENUM | NOT NULL | `PF_REGISTRATION`, `ESI_REGISTRATION`, `LABOUR_LICENSE`, `WC_POLICY`. |
| `document_number` | VARCHAR(100) | NOT NULL | The license or policy number. |
| `valid_from` | DATE | NOT NULL | Start date of validity. |
| `valid_to` | DATE | NOT NULL | Expiration date of the document. |
| `file_url` | VARCHAR(2048) | NOT NULL | S3/Object storage URI for the uploaded document. |
| `status` | ENUM | NOT NULL | `VERIFIED`, `EXPIRED`, `PENDING`. |
| `verified_by` | UUID | FK, NULL | User ID of the Principal Employer auditor who verified this. |

### 21.2.3 `contractor_workers`

The individual workers deployed by the contractor. This table is structurally parallel to `employees`.

| Column Name | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier for the worker. |
| `organization_id` | UUID | FK, NOT NULL | Tenant isolation key. |
| `contractor_id` | UUID | FK, NOT NULL | Links to `contractors`. |
| `first_name` | VARCHAR(100) | NOT NULL | Worker's first name. |
| `last_name` | VARCHAR(100) | NULL | Worker's last name. |
| `phone_number` | VARCHAR(20) | NOT NULL | Mobile number (used for SMS/WhatsApp notifications). |
| `national_id` | VARCHAR(255) | NULL | Encrypted Aadhar or equivalent national ID. |
| `gender` | ENUM | NULL | `MALE`, `FEMALE`, `OTHER`. |
| `date_of_birth` | DATE | NULL | Worker's date of birth (used for age verification). |
| `skill_category` | ENUM | NOT NULL | `UNSKILLED`, `SEMI_SKILLED`, `SKILLED`, `HIGHLY_SKILLED`. |
| `primary_trade_id` | UUID | FK, NOT NULL | Links to `trades` library (e.g., Mason, Electrician). |
| `status` | ENUM | NOT NULL | `ACTIVE`, `INACTIVE`, `BLACKLISTED`. |
| `daily_rate_agreement`| DECIMAL(10,2)| NULL | The agreed rate the org pays the contractor for this specific worker. |
| `created_at` | TIMESTAMPTZ | NOT NULL | Record creation timestamp. |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Last update timestamp. |

### 21.2.4 `work_orders`

Links a contractor to a specific project with defined terms, budgets, and headcount limits.

| Column Name | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK | Unique identifier. |
| `organization_id` | UUID | FK, NOT NULL | Tenant isolation key. |
| `contractor_id` | UUID | FK, NOT NULL | Links to `contractors`. |
| `project_id` | UUID | FK, NOT NULL | Links to `projects`. |
| `title` | VARCHAR(255) | NOT NULL | Short title of the work order. |
| `description` | TEXT | NULL | Detailed scope of work. |
| `start_date` | DATE | NOT NULL | Commencement date. |
| `end_date` | DATE | NOT NULL | Expected completion date. |
| `status` | ENUM | NOT NULL | `DRAFT`, `ACTIVE`, `COMPLETED`, `CANCELLED`. |
| `head_count_approved` | INT | NOT NULL | Maximum number of workers permitted under this WO. |
| `value` | DECIMAL(14,2)| NULL | Total financial value of the work order (if applicable). |

## 21.3 Polymorphic Operational Integration

To ensure the downstream engines (Attendance, Roster, Exceptions) remain decoupled from the worker's employment type, we use a polymorphic relationship in the operational aggregates.

### The `work_assignments` Table

The `work_assignments` table acts as the nexus between a worker and a site/zone/shift.

```sql
CREATE TABLE work_assignments (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL,
    worker_type VARCHAR(50) NOT NULL, -- 'EMPLOYEE' or 'CONTRACTOR_WORKER'
    worker_id UUID NOT NULL,          -- Links to employees.id or contractor_workers.id
    project_id UUID NOT NULL,
    site_id UUID NOT NULL,
    zone_id UUID,
    supervisor_id UUID,
    shift_id UUID NOT NULL,
    effective_from DATE NOT NULL,
    effective_to DATE,
    status VARCHAR(20) NOT NULL
);
```

### Implications
1. **AttendanceSession:** An `AttendanceSession` belongs to a `work_assignment_id`. When a check-in event occurs, the system resolves the assignment, verifies the geofence (using `site_id`), and logs the event. It does not need to branch logic for contractor vs direct.
2. **RosterEntry:** Rosters are planned against `work_assignment_id`. 
3. **LeaveBalance:** While mostly applicable to direct employees, if a contractor worker is granted specific time-off tracking, the identical table structure is used via `worker_type` + `worker_id`.

## 21.4 Worker Onboarding Flow

Contractor worker onboarding is decentralized to the Contractor Admin via a restricted self-service portal, minimizing administrative burden on the Principal Employer.

### Process Flow

1. **Contractor Login:** Contractor Admin logs into the Contractor Portal (with RBAC permission `contractor.manage_workers`). Their view is scoped entirely to their `contractor_id`.
2. **Data Entry:** Admin inputs worker demographics, skills, trade, and uploads KYC documents.
3. **Face Enrollment:** The worker uses the mobile app (or a site kiosk) to capture a live selfie for Face Verification enrollment. This generates a biometric template (see `15_FACE_ATTENDANCE.md`).
4. **Safety Review:** The Principal Employer's Safety Officer is notified via the Workflow Engine. They review the worker's profile and approve the onboarding.
5. **Assignment:** Upon approval, the system creates a `ContractorWorker` record and automatically provisions a `WorkAssignment` linking the worker to the appropriate `WorkOrder` and site.

```mermaid
sequenceDiagram
    actor CA as Contractor Admin
    participant CP as Contractor Portal
    participant API as API Gateway
    participant OE as Onboarding Engine
    participant SO as Safety Officer

    CA->>CP: Submit worker details & KYC
    CP->>API: POST /contractors/{id}/workers
    API->>OE: Initiate onboarding workflow
    OE->>SO: Trigger approval request
    SO->>OE: Approve onboarding
    OE->>API: Create ContractorWorker
    OE->>API: Generate WorkAssignment linked to WorkOrder
    API-->>CP: Onboarding Complete
```

## 21.5 Site Access Eligibility Pipeline

Before a contractor worker can successfully check in, the system runs a strict eligibility pipeline. Unlike direct employees who may have implicit access, contractors require explicit, valid compliance documentation.

When an `AttendanceEvent` of type `CHECK_IN` is received:

1. **Resolve Assignment:** Retrieve the active `WorkAssignment` for the `worker_id`.
2. **Check Contractor Status:** Verify the parent `Contractor` is `ACTIVE` (not `BLACKLISTED`).
    - *Error:* `CONTRACTOR_BLACKLISTED`
3. **Check Work Order Validity:** Verify the `WorkOrder` is `ACTIVE` and current date is within `start_date` and `end_date`.
    - *Error:* `WORK_ORDER_EXPIRED` or `WORK_ORDER_INACTIVE`
4. **Check Compliance Documents:** Validate that the contractor has an `ACTIVE` Labour License and WC (Workmen's Compensation) Policy applicable to the site, and the `valid_to` date has not passed.
    - *Error:* `CONTRACTOR_COMPLIANCE_EXPIRED`
5. **Check Worker Induction:** Validate if the worker has completed the mandatory Site Safety Induction (queried from `training_records`).
    - *Error:* `SAFETY_INDUCTION_REQUIRED`

If any check fails, the attendance event is rejected, the worker is denied entry (if integrated with turnstiles), and an alert is sent to the site supervisor.

## 21.6 Contractor Portal (Self-Service)

The Contractor Portal is a restricted interface designed for vendor self-management.

### Authorization & Scoping
- **RBAC Role:** `contractor_admin`.
- **Data Scoping:** Every API request originating from this portal enforces a strict `OWN` scope constraint. The user's JWT token contains a custom claim `{ "contractor_id": "uuid" }`. The application layer (and RLS policies) ensures they can only read/write data where `contractor_id` matches.

### Capabilities
- **Worker Management:** Add, update, and deactivate their own workers.
- **Attendance Visibility:** View real-time attendance, shifts, and exceptions **only** for their workers. They cannot see direct employees or workers from other contractors.
- **Compliance Submission:** Upload updated licenses (PF, ESI, WC Policy) when they are nearing expiration.
- **Billing Preview:** View the system-generated Proforma Invoice based on approved attendance.

## 21.7 Contractor Billing & Cost Tracking

Contractor workers do not run through the standard Payroll engine. Instead, their attendance drives the **Labour Cost Allocation** and **Contractor Billing** engines.

### Calculation Logic
1. **Regular Hours:** `days_worked` (from resolved Attendance Sessions) multiplied by the `daily_rate_agreement` from the `ContractorWorker` record.
2. **Overtime (OT):** OT is calculated server-side by the Overtime Engine (see `17_EXCEPTION_ENGINE.md`). Approved OT minutes are converted to hours and multiplied by the agreed contractor OT rate (often 2x the standard hourly equivalent).

### Proforma Invoice Generation
At the end of the billing cycle (e.g., monthly), the system automatically generates a "Contractor Proforma Invoice". This document reconciles the total attendance across all workers against the specific `WorkOrder`.

- **Server-Authoritative:** The invoice is generated based on system-captured, immutable attendance events. The contractor cannot arbitrarily submit an invoice for "500 man-days" if the attendance engine only registered 450.
- **Reconciliation:** The generated invoice is sent via the generic Approval Engine to the Project Manager for final sign-off before being pushed to the ERP/Finance system.

## 21.8 Principal Employer Compliance (Indian Law context)

Under Indian statutory law (e.g., Contract Labour Regulation and Abolition Act, EPF Act, ESI Act), the Principal Employer (the construction company) is ultimately liable if the subcontractor fails to deposit PF and ESI contributions for their workers.

### System Safeguards
1. **Challan Tracking:** The system requires the Contractor Admin to upload PF/ESI challans (deposit receipts) and ECRs (Electronic Challan cum Return) monthly via the Contractor Portal.
2. **Payment Blocking:** A workflow rule is enforced: If the PF/ESI challans for Month N are not uploaded and verified by the Compliance Officer, the system automatically blocks the approval of the Contractor Invoice for Month N+1.
3. **Audit Trail:** All compliance verifications create immutable records in the `audit_logs` table.

## 21.9 Blacklisting

Safety is paramount on construction sites. If a contractor worker commits a severe safety violation, engages in fraud (e.g., attendance spoofing), or breaches conduct rules, they can be blacklisted.

### Mechanics of Blacklisting
- The `status` field on `ContractorWorker` is set to `BLACKLISTED`.
- **Organization-Wide Scope:** Because the `ContractorWorker` is tied to the `organization_id`, a blacklisted worker is immediately barred from ALL sites across the entire organization.
- **Re-onboarding Prevention:** The worker's National ID (Aadhar) and biometric template hash are flagged. If the worker attempts to re-onboard under a *different* contractor within the same organization, the Onboarding Engine will reject the application based on biometric or ID duplication.

## 21.10 API Endpoints

The backend exposes the following RESTful endpoints for Contractor Management. Note that multi-tenancy is handled via the authenticated user's JWT.

### Contractor Core
- `POST /api/v1/contractors` - Create a new contractor.
- `GET /api/v1/contractors` - List contractors (paginated, filter by status).
- `GET /api/v1/contractors/:id` - Get contractor details.
- `PUT /api/v1/contractors/:id` - Update contractor details.
- `POST /api/v1/contractors/:id/blacklist` - Blacklist a contractor.

### Contractor Compliance
- `POST /api/v1/contractors/:id/compliance` - Upload a new compliance document.
- `GET /api/v1/contractors/:id/compliance` - List compliance documents.
- `PUT /api/v1/contractors/:id/compliance/:docId/verify` - Verify a document (Principal Employer only).

### Contractor Workers
- `POST /api/v1/contractors/:id/workers` - Onboard a new contractor worker.
- `GET /api/v1/contractors/:id/workers` - List workers for a contractor.
- `GET /api/v1/contractors/:id/workers/:workerId` - Get worker profile.
- `PUT /api/v1/contractors/:id/workers/:workerId` - Update worker details.
- `POST /api/v1/contractors/:id/workers/:workerId/blacklist` - Blacklist a specific worker.

### Operations & Billing
- `GET /api/v1/contractors/:id/attendance` - Fetch attendance records scoped to this contractor's workers. Supports date range and site filters.
- `GET /api/v1/contractors/:id/work-orders` - List work orders associated with the contractor.
- `GET /api/v1/contractors/:id/billing/proforma` - Generate/Retrieve the proforma invoice for a given billing period.
