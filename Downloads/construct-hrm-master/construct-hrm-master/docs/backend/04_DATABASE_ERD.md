# 04. Database ERD (Entity-Relationship Diagrams)

This document provides a comprehensive set of Mermaid Entity-Relationship Diagrams (ERDs) for the Construction Workforce HRM SaaS platform. It serves as a visual guide for developers and database administrators to understand the data model, relationships, and bounded contexts within the modular monolith architecture.

## 1. Global Overview ERD

This macro-level diagram illustrates how the primary aggregate roots connect across the system's bounded contexts. It maps the core domain chain: Employee → WorkAssignment → Project → Roster → Attendance → Payroll.

```mermaid
erDiagram
    Organization ||--o{ User : "has"
    Organization ||--o{ Employee : "employs"
    Organization ||--o{ Project : "manages"
    
    Employee ||--o{ WorkAssignment : "assigned to"
    ContractorWorker ||--o{ WorkAssignment : "assigned to"
    
    WorkAssignment }o--|| Project : "belongs to"
    WorkAssignment }o--|| Site : "located at"
    WorkAssignment ||--o{ Roster : "scheduled via"
    WorkAssignment ||--o{ AttendanceSession : "generates"
    
    Project ||--o{ Site : "contains"
    Site ||--o{ Zone : "divided into"
    
    Roster }o--|| Shift : "uses template"
    
    AttendanceSession ||--o{ AttendanceEvent : "composed of"
    AttendanceSession ||--o{ AttendanceException : "flags"
    
    AttendanceException ||--o{ AttendancePermission : "resolved by"
    
    Employee ||--o{ EmployeeSalary : "earns"
    EmployeeSalary ||--o{ PayrollItem : "calculated into"
    AttendanceSession ||--o{ PayrollItem : "feeds into"
    
    PayrollRun ||--o{ PayrollItem : "contains"
```

---

## 2. Domain-Specific ERDs

The following sections break down the global overview into detailed domain-specific models. All entities strictly adhere to the tenant isolation rule (`organization_id`) and effective dating where applicable.

### 2.1 Platform & Auth ERD

This domain manages the multi-tenant foundation, user authentication, and system-wide audits. Note that `User` (identity) is separate from `Employee` (HR record).

```mermaid
erDiagram
    Organization {
        UUID id PK
        VARCHAR name
        VARCHAR industry
        VARCHAR financial_year_start
        VARCHAR status
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    User {
        UUID id PK
        VARCHAR email
        VARCHAR phone
        VARCHAR password_hash
        VARCHAR mfa_status
        BOOLEAN is_active
        TIMESTAMPTZ created_at
    }

    OrganizationMember {
        UUID id PK
        UUID organization_id FK
        UUID user_id FK
        JSONB roles
        TIMESTAMPTZ joined_at
    }

    Branch {
        UUID id PK
        UUID organization_id FK
        VARCHAR name
        VARCHAR type
    }

    Department {
        UUID id PK
        UUID organization_id FK
        VARCHAR name
    }

    AuditLog {
        UUID id PK
        UUID organization_id FK
        UUID actor_id FK
        VARCHAR action
        VARCHAR entity_type
        UUID entity_id
        JSONB state_before
        JSONB state_after
        VARCHAR reason
        TIMESTAMPTZ timestamp
    }
    
    Notification {
        UUID id PK
        UUID organization_id FK
        UUID recipient_id FK
        VARCHAR channel
        JSONB payload
        VARCHAR status
        TIMESTAMPTZ created_at
    }

    Organization ||--o{ OrganizationMember : "has"
    User ||--o{ OrganizationMember : "belongs to"
    Organization ||--o{ Branch : "has"
    Organization ||--o{ Department : "has"
    Organization ||--o{ AuditLog : "tracks"
    Organization ||--o{ Notification : "sends"
    User ||--o{ Notification : "receives"
```

---

### 2.2 RBAC ERD

Role-Based Access Control governs what users can do within an organization. It supports custom roles and granular permissions.

```mermaid
erDiagram
    Role {
        UUID id PK
        UUID organization_id FK
        VARCHAR name
        VARCHAR description
        BOOLEAN is_system_default
    }

    Permission {
        UUID id PK
        VARCHAR resource
        VARCHAR action
        VARCHAR description
    }

    RolePermission {
        UUID role_id FK
        UUID permission_id FK
    }

    OrganizationMemberRole {
        UUID member_id FK
        UUID role_id FK
    }

    Role ||--o{ RolePermission : "grants"
    Permission ||--o{ RolePermission : "granted to"
    Role ||--o{ OrganizationMemberRole : "assigned to"
```

---

### 2.3 People & Construction ERD

This domain covers HR master records (Employees, Contractors) and physical construction hierarchy (Projects, Sites, Zones), along with the crucial `WorkAssignment` that links people to places.

```mermaid
erDiagram
    Employee {
        UUID id PK
        UUID organization_id FK
        VARCHAR employee_code
        VARCHAR name
        DATE dob
        VARCHAR mobile
        DATE joining_date
        VARCHAR status
    }

    Contractor {
        UUID id PK
        UUID organization_id FK
        VARCHAR company_name
        VARCHAR contact_person
        VARCHAR status
    }

    ContractorWorker {
        UUID id PK
        UUID contractor_id FK
        VARCHAR name
        VARCHAR trade
        VARCHAR status
    }

    Project {
        UUID id PK
        UUID organization_id FK
        VARCHAR code
        VARCHAR name
        UUID pm_id FK
        VARCHAR status
    }

    Site {
        UUID id PK
        UUID project_id FK
        VARCHAR name
        TEXT address
        VARCHAR status
    }

    Zone {
        UUID id PK
        UUID site_id FK
        UUID parent_zone_id FK
        VARCHAR name
    }

    WorkAssignment {
        UUID id PK
        UUID organization_id FK
        UUID worker_id FK
        VARCHAR worker_type
        UUID project_id FK
        UUID site_id FK
        UUID zone_id FK
        UUID supervisor_id FK
        UUID shift_id FK
        DATE start_date
        DATE end_date
        VARCHAR status
    }
    
    Supervisor {
        UUID id PK
        UUID employee_id FK
        VARCHAR scope
    }

    Employee ||--o{ WorkAssignment : "receives"
    Contractor ||--o{ ContractorWorker : "provides"
    ContractorWorker ||--o{ WorkAssignment : "receives"
    Project ||--o{ Site : "contains"
    Site ||--o{ Zone : "divided into"
    Zone ||--o{ Zone : "sub-divided"
    Project ||--o{ WorkAssignment : "hosts"
    Site ||--o{ WorkAssignment : "hosts"
    Supervisor ||--o{ WorkAssignment : "oversees"
```

---

### 2.4 Scheduling ERD

Handles Shift templates and their effective-dated instantiation as Rosters for workers.

```mermaid
erDiagram
    Shift {
        UUID id PK
        UUID organization_id FK
        VARCHAR name
        VARCHAR code
        VARCHAR shift_type
        TIME start_time
        TIME end_time
        VARCHAR timezone
        BOOLEAN is_cross_midnight
    }

    ShiftRule {
        UUID id PK
        UUID shift_id FK
        INT grace_minutes
        INT late_threshold_minutes
        INT early_checkout_threshold_minutes
        INT ot_threshold_minutes
        VARCHAR rounding_rule
        INT[] working_days
        DATE effective_from
        DATE effective_to
    }

    ShiftPeriod {
        UUID id PK
        UUID shift_id FK
        INT period_number
        TIME start_time
        TIME end_time
    }

    Roster {
        UUID id PK
        UUID organization_id FK
        UUID worker_id FK
        VARCHAR worker_type
        UUID work_assignment_id FK
        UUID shift_id FK
        DATE date
        VARCHAR status
    }
    
    ShiftRotationPattern {
        UUID id PK
        UUID organization_id FK
        VARCHAR pattern_name
    }
    
    ShiftRotationEntry {
        UUID id PK
        UUID pattern_id FK
        INT sequence_number
        UUID shift_id FK
        INT duration_days
    }

    Shift ||--o{ ShiftRule : "versioned as"
    Shift ||--o{ ShiftPeriod : "split into"
    Shift ||--o{ Roster : "applied as"
    ShiftRotationPattern ||--o{ ShiftRotationEntry : "defines sequence"
    Shift ||--o{ ShiftRotationEntry : "used in"
```

---

### 2.5 Attendance & Geofence ERD

The core event-sourced attendance engine, featuring sessions, raw events, geofence policies, and calculated exceptions.

```mermaid
erDiagram
    AttendanceSession {
        UUID id PK
        UUID organization_id FK
        UUID worker_id FK
        VARCHAR worker_type
        UUID work_assignment_id FK
        UUID shift_id FK
        UUID site_id FK
        DATE date
        VARCHAR status
        INT computed_late_minutes
        INT computed_early_minutes
        INT computed_working_minutes
        INT computed_overtime_minutes
        UUID correction_of_session_id FK
    }

    AttendanceEvent {
        UUID id PK
        UUID session_id FK
        VARCHAR event_type
        TIMESTAMPTZ captured_at
        DECIMAL latitude
        DECIMAL longitude
        DECIMAL computed_distance_meters
        VARCHAR geofence_result
        VARCHAR face_verification_result
        VARCHAR event_source
        BOOLEAN is_immutable
    }

    AttendanceException {
        UUID id PK
        UUID session_id FK
        UUID event_id FK
        VARCHAR type
        VARCHAR severity
        INT computed_value
        VARCHAR status
        TIMESTAMPTZ resolved_at
    }

    SiteLocationPolicySnapshot {
        UUID id PK
        UUID site_id FK
        JSONB policy_json
        DATE effective_from
        DATE effective_to
    }
    
    AttendanceException ||--o| AttendancePermission : "resolved by"
    AttendanceSession ||--o{ AttendanceEvent : "contains"
    AttendanceSession ||--o{ AttendanceException : "flags"
    Site ||--o{ SiteLocationPolicySnapshot : "versioned policy"
    AttendanceSession ||--o| AttendanceSession : "corrected by"
```

---

### 2.6 Leave & Permissions ERD

Manages statutory/organizational leave balances, absence requests, and the resolution of attendance exceptions (Permissions).

```mermaid
erDiagram
    LeaveType {
        UUID id PK
        UUID organization_id FK
        VARCHAR name
        BOOLEAN is_paid
    }

    LeavePolicy {
        UUID id PK
        UUID leave_type_id FK
        VARCHAR accrual_rule
        INT carry_forward_cap
        BOOLEAN negative_balance_allowed
    }

    LeaveBalance {
        UUID id PK
        UUID employee_id FK
        UUID leave_type_id FK
        DECIMAL available_balance
        DATE as_of_date
    }

    LeaveRequest {
        UUID id PK
        UUID employee_id FK
        UUID leave_type_id FK
        DATE start_date
        DATE end_date
        BOOLEAN is_half_day
        VARCHAR status
    }

    AttendancePermission {
        UUID id PK
        UUID exception_id FK
        VARCHAR permission_type
        VARCHAR reason
        VARCHAR status
        UUID decided_by_id FK
    }

    Holiday {
        UUID id PK
        UUID organization_id FK
        UUID site_id FK
        DATE date
        VARCHAR name
    }

    LeaveType ||--o{ LeavePolicy : "configured via"
    LeaveType ||--o{ LeaveBalance : "tracked as"
    LeaveType ||--o{ LeaveRequest : "requested as"
```

---

### 2.7 Payroll & Overtime ERD

Handles salary definitions, components, transactional payroll runs, and the resulting payslips.

```mermaid
erDiagram
    SalaryStructure {
        UUID id PK
        UUID organization_id FK
        VARCHAR name
        VARCHAR code
    }

    SalaryComponent {
        UUID id PK
        UUID salary_structure_id FK
        VARCHAR name
        VARCHAR component_type
        VARCHAR calculation_type
        DECIMAL calculation_value
        UUID compliance_rule_id FK
    }

    EmployeeSalary {
        UUID id PK
        UUID employee_id FK
        UUID salary_structure_id FK
        DECIMAL gross_salary
        DECIMAL net_salary
        DATE effective_from
        DATE effective_to
        JSONB components_snapshot
    }

    PayrollPeriod {
        UUID id PK
        UUID organization_id FK
        VARCHAR period_type
        DATE period_start
        DATE period_end
        INT year
        INT month
        VARCHAR status
    }

    PayrollRun {
        UUID id PK
        UUID payroll_period_id FK
        INT run_number
        VARCHAR status
        JSONB compliance_rule_snapshot
        DECIMAL total_gross
    }

    PayrollItem {
        UUID id PK
        UUID payroll_run_id FK
        UUID employee_id FK
        INT working_days_in_period
        INT days_worked
        DECIMAL lop_days
        DECIMAL gross_earnings
        DECIMAL total_deductions
        DECIMAL net_pay
        JSONB component_breakdown
        VARCHAR status
    }

    Payslip {
        UUID id PK
        UUID payroll_item_id FK
        VARCHAR storage_ref
        TIMESTAMPTZ generated_at
        BOOLEAN is_distributed
    }
    
    OvertimeRecord {
        UUID id PK
        UUID work_assignment_id FK
        DATE date
        INT computed_minutes
        INT approved_minutes
        VARCHAR approval_status
    }

    SalaryStructure ||--o{ SalaryComponent : "contains"
    SalaryStructure ||--o{ EmployeeSalary : "assigned as"
    PayrollPeriod ||--o{ PayrollRun : "processed in"
    PayrollRun ||--o{ PayrollItem : "calculates for"
    EmployeeSalary ||--o{ PayrollItem : "referenced by"
    PayrollItem ||--o| Payslip : "generates"
    WorkAssignment ||--o{ OvertimeRecord : "accrues"
```

---

### 2.8 Compliance & Workflow ERD

Models version-controlled statutory compliance rules (like PF/ESI thresholds) and the generic workflow/approval engine.

```mermaid
erDiagram
    ComplianceRule {
        UUID id PK
        VARCHAR requirement_key
        VARCHAR jurisdiction
        DATE effective_from
        DATE effective_to
        JSONB rule_value
        VARCHAR review_status
    }

    ApprovalChainDefinition {
        UUID id PK
        UUID organization_id FK
        VARCHAR subject_type
        JSONB level_definitions
    }

    ApprovalRequest {
        UUID id PK
        VARCHAR subject_type
        UUID subject_id
        UUID chain_definition_id FK
        INT current_level
        VARCHAR status
    }

    ApprovalAction {
        UUID id PK
        UUID approval_request_id FK
        UUID actor_id FK
        VARCHAR action
        VARCHAR comments
        TIMESTAMPTZ timestamp
    }

    WorkflowDefinition {
        UUID id PK
        VARCHAR event_key
        JSONB conditions
        JSONB actions
    }

    WorkflowExecution {
        UUID id PK
        UUID workflow_definition_id FK
        VARCHAR status
        JSONB execution_log
    }

    ComplianceRule ||--o{ SalaryComponent : "governs"
    ApprovalChainDefinition ||--o{ ApprovalRequest : "instantiates"
    ApprovalRequest ||--o{ ApprovalAction : "tracks"
    WorkflowDefinition ||--o{ WorkflowExecution : "executes"
```

---

### 2.9 Labour Cost Allocation ERD

The financial translation of attendance and payroll data into project-specific cost metrics. Used heavily by the finance department to evaluate project profitability.

```mermaid
erDiagram
    LabourCostAllocation {
        UUID id PK
        UUID organization_id FK
        UUID project_id FK
        UUID work_assignment_id FK
        DATE date
        DECIMAL regular_amount
        DECIMAL ot_amount
        VARCHAR allocation_source
        TIMESTAMPTZ created_at
    }

    ProjectBudget {
        UUID id PK
        UUID project_id FK
        DECIMAL total_budget
        DECIMAL allocated_labour_cost
        DECIMAL remaining_labour_budget
    }

    LabourCostAllocation }o--|| WorkAssignment : "allocated from"
    LabourCostAllocation }o--|| Project : "billed to"
    Project ||--o| ProjectBudget : "monitors"
```

---

### 2.10 Onboarding & Documents ERD

Manages the lifecycle of new hires and document verification processes required for compliance.

```mermaid
erDiagram
    OnboardingProfile {
        UUID id PK
        UUID organization_id FK
        VARCHAR first_name
        VARCHAR last_name
        VARCHAR role_applied
        VARCHAR status
        JSONB collected_data
    }

    Document {
        UUID id PK
        UUID owner_id FK
        VARCHAR owner_type
        VARCHAR document_type
        VARCHAR storage_ref
        DATE issue_date
        DATE expiry_date
        VARCHAR verification_status
    }

    DocumentVersion {
        UUID id PK
        UUID document_id FK
        VARCHAR storage_ref
        TIMESTAMPTZ uploaded_at
        VARCHAR uploaded_by
    }

    OnboardingProfile ||--o{ Document : "submits"
    Employee ||--o{ Document : "owns"
    ContractorWorker ||--o{ Document : "owns"
    Document ||--o{ DocumentVersion : "maintains"
```

---

### 2.11 Assets & Logistics ERD

Tracks the allocation of tools, safety gear, and vehicles to workers or projects.

```mermaid
erDiagram
    AssetCategory {
        UUID id PK
        UUID organization_id FK
        VARCHAR name
        BOOLEAN requires_return
    }

    Asset {
        UUID id PK
        UUID category_id FK
        VARCHAR identifier
        VARCHAR status
        DATE purchase_date
        DECIMAL value
    }

    AssetAssignment {
        UUID id PK
        UUID asset_id FK
        UUID assignee_id FK
        VARCHAR assignee_type
        TIMESTAMPTZ assigned_at
        TIMESTAMPTZ returned_at
        VARCHAR condition_on_return
    }

    AssetCategory ||--o{ Asset : "categorizes"
    Asset ||--o{ AssetAssignment : "assigned via"
    Employee ||--o{ AssetAssignment : "receives"
    Project ||--o{ AssetAssignment : "hosts"
```

---

### Design Notes & Constraints

- **Multi-tenancy:** All tables (except tenant-agnostic global dictionary tables like generic trades/skills) include `organization_id` to ensure absolute data isolation.
- **Server-Side Operations:** The ERD emphasizes derived attributes (e.g., `computed_late_minutes` in `AttendanceSession`) which are managed exclusively via the backend engines, never written directly by client apps.
- **Data Integrity:** Historical tracking is guaranteed through `effective_from` and `effective_to` patterns in `ShiftRule`, `EmployeeSalary`, `SiteLocationPolicySnapshot`, and `ComplianceRule`. 
- **Modularity:** Tables referencing `subject_id` or `subject_type` (like `ApprovalRequest`) handle generic cross-cutting concerns without introducing tight coupling to specific modules.
- **Naming Conventions:** All entity names in the Mermaid diagrams are strictly CamelCase, omitting any hyphens or spaces to ensure valid parsing and diagram rendering. Primary Keys and Foreign Keys are denoted clearly. 
- **Polymorphism Caution:** While used for `worker_type` (`Employee` vs `ContractorWorker`), explicit foreign keys are maintained at the database layer where possible, or handled via business logic in the repository layer to prevent orphaned records.
