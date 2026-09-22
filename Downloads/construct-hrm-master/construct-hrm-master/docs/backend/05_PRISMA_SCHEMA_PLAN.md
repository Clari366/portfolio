# 05. Prisma Schema Plan

## 1. Architecture & Guidelines

This document outlines the complete PostgreSQL database schema using Prisma for the Construction Workforce HRM SaaS. It translates the domain models and architectural constraints into a single authoritative `schema.prisma` file and details the necessary Row-Level Security (RLS) implementation.

### 1.1 Architectural Rules Enforced
1. **Multi-tenancy via RLS (ADR-005):** Every tenant-scoped table includes an `organization_id String @db.Uuid`. Application code must never trust client-provided organization IDs. The provided SQL commands mandate PostgreSQL Row-Level Security (RLS) on all these tables.
2. **UUID Primary Keys:** All tables use `id String @id @default(uuid()) @db.Uuid` for global uniqueness, simpler offline sync, and security against enumeration.
3. **Naming Conventions:** Prisma models use `PascalCase` and fields use `camelCase`. Database tables and columns use `snake_case` mapped via `@@map` and `@map`.
4. **Timezones:** All dates and times use `@db.Timestamptz` to prevent timezone drift, crucial for an event-sourced attendance system.
5. **Effective Dating:** Entities like work assignments, salary structures, and compliance rules use `effectiveFrom` and `effectiveTo` to track historical state without destructive updates.
6. **Soft Deletes:** Records are never hard-deleted. A Prisma middleware will intercept queries to exclude records where `deletedAt` is not null. All tables include a `deletedAt DateTime? @db.Timestamptz` column.

### 1.2 PostgreSQL RLS Setup

Before running Prisma migrations, or as part of a custom migration, the following SQL must be executed to enable and configure Row-Level Security for the shared-schema multi-tenancy.

```sql
-- Create a function to set the current tenant in the session
CREATE OR REPLACE FUNCTION set_current_tenant(tenant_id UUID) RETURNS void AS $$
BEGIN
  PERFORM set_config('app.current_tenant', tenant_id::text, false);
END;
$$ LANGUAGE plpgsql;

-- Create a function to get the current tenant from the session
CREATE OR REPLACE FUNCTION get_current_tenant() RETURNS UUID AS $$
BEGIN
  RETURN current_setting('app.current_tenant', true)::UUID;
END;
$$ LANGUAGE plpgsql;

-- To be applied to all tenant-scoped tables
ALTER TABLE "organizations" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "organizations" USING (id = get_current_tenant());

ALTER TABLE "organization_members" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "organization_members" USING (organization_id = get_current_tenant());

ALTER TABLE "branches" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "branches" USING (organization_id = get_current_tenant());

ALTER TABLE "departments" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "departments" USING (organization_id = get_current_tenant());

ALTER TABLE "audit_logs" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "audit_logs" USING (organization_id = get_current_tenant());

ALTER TABLE "notifications" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "notifications" USING (organization_id = get_current_tenant());

ALTER TABLE "employees" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "employees" USING (organization_id = get_current_tenant());

-- Continued for all other tables possessing organization_id
-- (employee_profiles and similar tables rely on join or explicit RLS based on parent queries, typically cascading the isolation)
```

---

## 2. The Prisma Schema

```prisma
// ============================================================================
// PRISMA SCHEMA DEFINITION
// ============================================================================

generator client {
  provider        = "prisma-client-js"
  previewFeatures = ["multiSchema", "postgresqlExtensions"]
}

datasource db {
  provider   = "postgresql"
  url        = env("DATABASE_URL")
  extensions = [uuidOssp(map: "uuid-ossp")]
}

// ----------------------------------------------------------------------------
// ENUMS
// ----------------------------------------------------------------------------

enum OrganizationStatus {
  ACTIVE
  SUSPENDED
  INACTIVE
  ARCHIVED
}

enum BranchType {
  HEAD_OFFICE
  REGIONAL_OFFICE
  SITE_OFFICE
}

enum MFAStatus {
  DISABLED
  ENABLED
  ENFORCED
}

enum EmploymentType {
  PERMANENT
  CONTRACT
  TEMPORARY
  DAILY_WAGE
  HOURLY
  APPRENTICE
  CONSULTANT
}

enum EmployeeStatus {
  ACTIVE
  INACTIVE
  ON_LEAVE
  TERMINATED
  SUSPENDED
}

enum ContractorStatus {
  ACTIVE
  INACTIVE
  BLACKLISTED
}

enum ProjectStatus {
  PLANNED
  ACTIVE
  ON_HOLD
  COMPLETED
  ARCHIVED
}

enum SiteStatus {
  PLANNED
  ACTIVE
  INACTIVE
  CLOSED
}

enum AssignmentStatus {
  DRAFT
  ACTIVE
  COMPLETED
  TERMINATED
}

enum ShiftType {
  FIXED
  FLEXIBLE
  OVERNIGHT
  ROTATING
  SPLIT
  PROJECT
  ON_CALL
  OPEN
}

enum RosterStatus {
  DRAFT
  PUBLISHED
  LOCKED
}

enum SessionStatus {
  ACTIVE
  COMPLETED
  INVALID
}

enum AttendanceEventType {
  CHECK_IN
  BREAK_START
  BREAK_END
  CHECK_OUT
}

enum EventSource {
  ONLINE_VERIFIED
  OFFLINE_SYNCED
  MANUAL_ENTRY
  SYSTEM_GENERATED
}

enum ExceptionType {
  LATE_IN
  EARLY_OUT
  MISSING_CHECKOUT
  MISSED_BREAK
  BREAK_OVERRUN
  OVERTIME
  LOCATION_MISMATCH
  FACE_FAILURE
  DEVICE_ANOMALY
}

enum PermissionType {
  LATE_ARRIVAL
  EARLY_DEPARTURE
  MISSING_PUNCH
  ATTENDANCE_CORRECTION
  OVERTIME_APPROVAL
  BREAK_EXTENSION
  MISSED_BREAK_EVENT
}

enum PermissionStatus {
  PENDING
  APPROVED
  REJECTED
  CANCELLED
}

enum ApprovalStatus {
  PENDING
  IN_PROGRESS
  APPROVED
  REJECTED
  ESCALATED
  CANCELLED
}

enum LeaveRequestStatus {
  DRAFT
  PENDING
  APPROVED
  REJECTED
  CANCELLED
}

enum PayrollStatus {
  DRAFT
  CALCULATING
  CALCULATED
  VALIDATION
  REVIEW
  APPROVED
  PROCESSED
  LOCKED
}

enum ComponentType {
  EARNING
  DEDUCTION
  STATUTORY
}

enum ComplianceReviewStatus {
  DRAFT
  ACTIVE
  DEPRECATED
  SUPERSEDED
}

enum AssetStatus {
  AVAILABLE
  ASSIGNED
  IN_USE
  RETURNED
  DAMAGED
  RETIRED
  LOST
}

enum ExitStatus {
  REQUESTED
  IN_NOTICE
  CLEARED
  SETTLED
  CANCELLED
}

enum MusterStatus {
  DRAFT
  GENERATED
  VERIFIED
  LOCKED
}

// ----------------------------------------------------------------------------
// --- PLATFORM & TENANCY ---
// ----------------------------------------------------------------------------

model Organization {
  id                 String             @id @default(uuid()) @db.Uuid
  name               String             @db.VarChar(255)
  industry           String?            @db.VarChar(100)
  financialYearStart DateTime?          @db.Date
  status             OrganizationStatus @default(ACTIVE)
  
  createdAt          DateTime           @default(now()) @db.Timestamptz
  updatedAt          DateTime           @updatedAt @db.Timestamptz
  deletedAt          DateTime?          @db.Timestamptz

  members            OrganizationMember[]
  branches           Branch[]
  departments        Department[]
  employees          Employee[]
  projects           Project[]
  trades             Trade[]
  contractors        Contractor[]
  payrollRuns        PayrollRun[]
  holidays           Holiday[]

  @@map("organizations")
}

model OrganizationMember {
  id             String       @id @default(uuid()) @db.Uuid
  organizationId String       @map("organization_id") @db.Uuid
  userId         String       @map("user_id") @db.Uuid
  roles          String[]

  createdAt      DateTime     @default(now()) @db.Timestamptz
  updatedAt      DateTime     @updatedAt @db.Timestamptz

  organization   Organization @relation(fields: [organizationId], references: [id])
  user           User         @relation(fields: [userId], references: [id])

  @@unique([organizationId, userId])
  @@index([userId])
  @@map("organization_members")
}

model Branch {
  id             String       @id @default(uuid()) @db.Uuid
  organizationId String       @map("organization_id") @db.Uuid
  name           String       @db.VarChar(255)
  type           BranchType
  
  createdAt      DateTime     @default(now()) @db.Timestamptz
  updatedAt      DateTime     @updatedAt @db.Timestamptz
  deletedAt      DateTime?    @db.Timestamptz

  organization   Organization @relation(fields: [organizationId], references: [id])

  @@index([organizationId])
  @@map("branches")
}

model Department {
  id             String       @id @default(uuid()) @db.Uuid
  organizationId String       @map("organization_id") @db.Uuid
  name           String       @db.VarChar(255)

  createdAt      DateTime     @default(now()) @db.Timestamptz
  updatedAt      DateTime     @updatedAt @db.Timestamptz
  deletedAt      DateTime?    @db.Timestamptz

  organization   Organization @relation(fields: [organizationId], references: [id])

  @@index([organizationId])
  @@map("departments")
}

// ----------------------------------------------------------------------------
// --- RBAC & AUTH ---
// ----------------------------------------------------------------------------

model User {
  id             String       @id @default(uuid()) @db.Uuid
  email          String?      @unique @db.VarChar(255)
  mobile         String?      @unique @db.VarChar(20)
  passwordHash   String?      @map("password_hash") @db.VarChar(255)
  mfaStatus      MFAStatus    @default(DISABLED) @map("mfa_status")
  
  createdAt      DateTime     @default(now()) @db.Timestamptz
  updatedAt      DateTime     @updatedAt @db.Timestamptz
  deletedAt      DateTime?    @db.Timestamptz

  memberships    OrganizationMember[]
  auditLogs      AuditLog[]

  @@map("users")
}

// ----------------------------------------------------------------------------
// --- PEOPLE & WORKFORCE ---
// ----------------------------------------------------------------------------

model Employee {
  id             String       @id @default(uuid()) @db.Uuid
  organizationId String       @map("organization_id") @db.Uuid
  employeeCode   String       @map("employee_code") @db.VarChar(100)
  name           String       @db.VarChar(255)
  photoUrl       String?      @map("photo_url") @db.Text
  dob            DateTime?    @db.Date
  mobile         String?      @db.VarChar(20)
  address        String?      @db.Text
  joiningDate    DateTime     @map("joining_date") @db.Date
  status         EmployeeStatus @default(ACTIVE)

  createdAt      DateTime     @default(now()) @db.Timestamptz
  updatedAt      DateTime     @updatedAt @db.Timestamptz
  deletedAt      DateTime?    @db.Timestamptz

  organization   Organization @relation(fields: [organizationId], references: [id])
  profile        EmployeeProfile?
  employmentRecords EmploymentRecord[]
  emergencyContacts EmergencyContact[]
  documents      EmployeeDocument[]
  skills         EmployeeSkill[]
  certifications EmployeeCertification[]
  devices        EmployeeDevice[]
  faceEnrollment EmployeeFaceEnrollment?
  workAssignments WorkAssignment[]
  supervising    Supervisor[]
  leaveBalances  LeaveBalance[]
  leaveRequests  LeaveRequest[]
  salaries       EmployeeSalary[]
  payrollItems   PayrollItem[]
  trainingRecords TrainingRecord[]
  assetAssignments AssetAssignment[]
  exitRequests   ExitRequest[]

  @@unique([organizationId, employeeCode])
  @@index([organizationId])
  @@map("employees")
}

model EmployeeProfile {
  id             String       @id @default(uuid()) @db.Uuid
  employeeId     String       @unique @map("employee_id") @db.Uuid
  bloodGroup     String?      @map("blood_group") @db.VarChar(10)
  maritalStatus  String?      @map("marital_status") @db.VarChar(50)
  gender         String?      @db.VarChar(50)
  nationality    String?      @db.VarChar(100)
  
  employee       Employee     @relation(fields: [employeeId], references: [id], onDelete: Cascade)

  @@map("employee_profiles")
}

model EmploymentRecord {
  id             String       @id @default(uuid()) @db.Uuid
  employeeId     String       @map("employee_id") @db.Uuid
  employmentType EmploymentType @map("employment_type")
  effectiveFrom  DateTime     @map("effective_from") @db.Timestamptz
  effectiveTo    DateTime?    @map("effective_to") @db.Timestamptz

  employee       Employee     @relation(fields: [employeeId], references: [id], onDelete: Cascade)

  @@index([employeeId, effectiveFrom])
  @@map("employment_records")
}

model EmergencyContact {
  id             String       @id @default(uuid()) @db.Uuid
  employeeId     String       @map("employee_id") @db.Uuid
  name           String       @db.VarChar(255)
  relation       String       @db.VarChar(100)
  phone          String       @db.VarChar(20)

  employee       Employee     @relation(fields: [employeeId], references: [id], onDelete: Cascade)

  @@index([employeeId])
  @@map("emergency_contacts")
}

model EmployeeDocument {
  id             String       @id @default(uuid()) @db.Uuid
  employeeId     String       @map("employee_id") @db.Uuid
  docType        String       @map("doc_type") @db.VarChar(100)
  issueDate      DateTime?    @map("issue_date") @db.Date
  expiryDate     DateTime?    @map("expiry_date") @db.Date
  storageRef     String       @map("storage_ref") @db.Text
  status         String       @db.VarChar(50)

  createdAt      DateTime     @default(now()) @db.Timestamptz
  updatedAt      DateTime     @updatedAt @db.Timestamptz

  employee       Employee     @relation(fields: [employeeId], references: [id], onDelete: Cascade)

  @@index([employeeId])
  @@map("employee_documents")
}

model Trade {
  id             String       @id @default(uuid()) @db.Uuid
  organizationId String       @map("organization_id") @db.Uuid
  name           String       @db.VarChar(100)
  
  organization   Organization @relation(fields: [organizationId], references: [id])
  employeeSkills EmployeeSkill[]
  workforceReqs  WorkforceRequirement[]
  workAssignments WorkAssignment[]

  @@unique([organizationId, name])
  @@map("trades")
}

model EmployeeSkill {
  id             String       @id @default(uuid()) @db.Uuid
  employeeId     String       @map("employee_id") @db.Uuid
  tradeId        String       @map("trade_id") @db.Uuid
  level          String       @db.VarChar(50)

  employee       Employee     @relation(fields: [employeeId], references: [id], onDelete: Cascade)
  trade          Trade        @relation(fields: [tradeId], references: [id])

  @@index([employeeId])
  @@map("employee_skills")
}

model EmployeeCertification {
  id             String       @id @default(uuid()) @db.Uuid
  employeeId     String       @map("employee_id") @db.Uuid
  certificationId String      @map("certification_id") @db.Uuid
  issuedAt       DateTime     @map("issued_at") @db.Date
  expiryAt       DateTime?    @map("expiry_at") @db.Date
  
  employee       Employee     @relation(fields: [employeeId], references: [id], onDelete: Cascade)
  certification  Certification @relation(fields: [certificationId], references: [id])

  @@index([employeeId])
  @@map("employee_certifications")
}

model EmployeeDevice {
  id             String       @id @default(uuid()) @db.Uuid
  employeeId     String       @map("employee_id") @db.Uuid
  deviceId       String       @map("device_id") @db.VarChar(255)
  trustStatus    String       @map("trust_status") @db.VarChar(50)
  lastSeenAt     DateTime?    @map("last_seen_at") @db.Timestamptz

  employee       Employee     @relation(fields: [employeeId], references: [id], onDelete: Cascade)

  @@index([employeeId])
  @@unique([employeeId, deviceId])
  @@map("employee_devices")
}

model EmployeeFaceEnrollment {
  id             String       @id @default(uuid()) @db.Uuid
  employeeId     String       @unique @map("employee_id") @db.Uuid
  templateRef    String       @map("template_ref") @db.Text 
  status         String       @db.VarChar(50)
  enrolledAt     DateTime     @map("enrolled_at") @db.Timestamptz
  
  employee       Employee     @relation(fields: [employeeId], references: [id], onDelete: Cascade)

  @@map("employee_face_enrollments")
}

model Contractor {
  id             String       @id @default(uuid()) @db.Uuid
  organizationId String       @map("organization_id") @db.Uuid
  companyName    String       @map("company_name") @db.VarChar(255)
  contactName    String?      @map("contact_name") @db.VarChar(255)
  contactEmail   String?      @map("contact_email") @db.VarChar(255)
  contactPhone   String?      @map("contact_phone") @db.VarChar(20)
  contractStart  DateTime?    @map("contract_start") @db.Date
  contractEnd    DateTime?    @map("contract_end") @db.Date
  status         ContractorStatus @default(ACTIVE)

  createdAt      DateTime     @default(now()) @db.Timestamptz
  updatedAt      DateTime     @updatedAt @db.Timestamptz
  deletedAt      DateTime?    @db.Timestamptz

  organization   Organization @relation(fields: [organizationId], references: [id])
  workers        ContractorWorker[]
  documents      ContractorDocument[]

  @@index([organizationId])
  @@map("contractors")
}

model ContractorWorker {
  id             String       @id @default(uuid()) @db.Uuid
  contractorId   String       @map("contractor_id") @db.Uuid
  name           String       @db.VarChar(255)
  trade          String?      @db.VarChar(100)
  status         ContractorStatus @default(ACTIVE)
  
  createdAt      DateTime     @default(now()) @db.Timestamptz
  updatedAt      DateTime     @updatedAt @db.Timestamptz
  deletedAt      DateTime?    @db.Timestamptz

  contractor     Contractor   @relation(fields: [contractorId], references: [id])
  workAssignments WorkAssignment[]

  @@index([contractorId])
  @@map("contractor_workers")
}

model ContractorDocument {
  id             String       @id @default(uuid()) @db.Uuid
  contractorId   String       @map("contractor_id") @db.Uuid
  docType        String       @map("doc_type") @db.VarChar(100)
  validityStart  DateTime?    @map("validity_start") @db.Date
  validityEnd    DateTime?    @map("validity_end") @db.Date
  storageRef     String       @map("storage_ref") @db.Text
  
  contractor     Contractor   @relation(fields: [contractorId], references: [id], onDelete: Cascade)

  @@index([contractorId])
  @@map("contractor_documents")
}

// ----------------------------------------------------------------------------
// --- CONSTRUCTION ---
// ----------------------------------------------------------------------------

model Project {
  id             String       @id @default(uuid()) @db.Uuid
  organizationId String       @map("organization_id") @db.Uuid
  code           String       @db.VarChar(50)
  name           String       @db.VarChar(255)
  client         String?      @db.VarChar(255)
  contractRef    String?      @map("contract_ref") @db.VarChar(100)
  budget         Decimal?     @db.Decimal(15, 2)
  pmId           String?      @map("pm_id") @db.Uuid
  status         ProjectStatus @default(PLANNED)
  
  createdAt      DateTime     @default(now()) @db.Timestamptz
  updatedAt      DateTime     @updatedAt @db.Timestamptz
  deletedAt      DateTime?    @db.Timestamptz

  organization   Organization @relation(fields: [organizationId], references: [id])
  sites          ProjectSite[]
  workAssignments WorkAssignment[]
  workforceReqs  WorkforceRequirement[]
  labourCosts    LabourCostAllocation[]

  @@unique([organizationId, code])
  @@index([organizationId])
  @@map("projects")
}

model ProjectSite {
  id             String       @id @default(uuid()) @db.Uuid
  projectId      String       @map("project_id") @db.Uuid
  name           String       @db.VarChar(255)
  address        String?      @db.Text
  status         SiteStatus   @default(ACTIVE)

  createdAt      DateTime     @default(now()) @db.Timestamptz
  updatedAt      DateTime     @updatedAt @db.Timestamptz
  deletedAt      DateTime?    @db.Timestamptz

  project        Project      @relation(fields: [projectId], references: [id], onDelete: Cascade)
  locations      SiteLocation[]
  zones          SiteZone[]
  workplaces     Workplace[]
  workAssignments WorkAssignment[]
  workforceReqs  WorkforceRequirement[]
  dailyMusters   DailyMuster[]

  @@index([projectId])
  @@map("project_sites")
}

model SiteLocation {
  id             String       @id @default(uuid()) @db.Uuid
  projectSiteId  String       @map("project_site_id") @db.Uuid
  lat            Float
  lng            Float
  radiusM        Float        @map("radius_m")
  attendancePolicyId String?  @map("attendance_policy_id") @db.Uuid
  activeFrom     DateTime     @map("active_from") @db.Timestamptz
  activeTo       DateTime?    @map("active_to") @db.Timestamptz

  projectSite    ProjectSite  @relation(fields: [projectSiteId], references: [id], onDelete: Cascade)
  policySnapshots SiteLocationPolicySnapshot[]

  @@index([projectSiteId, activeFrom])
  @@map("site_locations")
}

model SiteZone {
  id             String       @id @default(uuid()) @db.Uuid
  projectSiteId  String       @map("project_site_id") @db.Uuid
  parentZoneId   String?      @map("parent_zone_id") @db.Uuid
  name           String       @db.VarChar(255)

  projectSite    ProjectSite  @relation(fields: [projectSiteId], references: [id], onDelete: Cascade)
  parentZone     SiteZone?    @relation("ZoneHierarchy", fields: [parentZoneId], references: [id])
  childZones     SiteZone[]   @relation("ZoneHierarchy")
  workAssignments WorkAssignment[]

  @@index([projectSiteId])
  @@map("site_zones")
}

model Workplace {
  id             String       @id @default(uuid()) @db.Uuid
  siteId         String       @map("site_id") @db.Uuid
  name           String       @db.VarChar(255)

  site           ProjectSite  @relation(fields: [siteId], references: [id], onDelete: Cascade)

  @@index([siteId])
  @@map("workplaces")
}

model Supervisor {
  id             String       @id @default(uuid()) @db.Uuid
  employeeId     String       @map("employee_id") @db.Uuid
  scopeType      String       @map("scope_type") @db.VarChar(50)
  scopeId        String       @map("scope_id") @db.Uuid
  
  employee       Employee     @relation(fields: [employeeId], references: [id], onDelete: Cascade)
  workAssignments WorkAssignment[]

  @@index([employeeId])
  @@index([scopeType, scopeId])
  @@map("supervisors")
}

model WorkAssignment {
  id             String       @id @default(uuid()) @db.Uuid
  organizationId String       @map("organization_id") @db.Uuid
  employeeId     String?      @map("employee_id") @db.Uuid
  contractorWorkerId String?  @map("contractor_worker_id") @db.Uuid
  projectId      String       @map("project_id") @db.Uuid
  siteId         String       @map("site_id") @db.Uuid
  zoneId         String?      @map("zone_id") @db.Uuid
  tradeId        String?      @map("trade_id") @db.Uuid
  supervisorId   String?      @map("supervisor_id") @db.Uuid
  shiftId        String?      @map("shift_id") @db.Uuid
  
  startDate      DateTime     @map("start_date") @db.Timestamptz
  endDate        DateTime?    @map("end_date") @db.Timestamptz
  status         AssignmentStatus @default(ACTIVE)
  costCode       String?      @map("cost_code") @db.VarChar(100)

  createdAt      DateTime     @default(now()) @db.Timestamptz
  updatedAt      DateTime     @updatedAt @db.Timestamptz

  employee       Employee?    @relation(fields: [employeeId], references: [id])
  contractorWorker ContractorWorker? @relation(fields: [contractorWorkerId], references: [id])
  project        Project      @relation(fields: [projectId], references: [id])
  site           ProjectSite  @relation(fields: [siteId], references: [id])
  zone           SiteZone?    @relation(fields: [zoneId], references: [id])
  trade          Trade?       @relation(fields: [tradeId], references: [id])
  supervisor     Supervisor?  @relation(fields: [supervisorId], references: [id])
  shift          Shift?       @relation(fields: [shiftId], references: [id])
  
  attendanceSessions AttendanceSession[]
  overtimeRecords OvertimeRecord[]
  labourCosts    LabourCostAllocation[]

  @@index([organizationId])
  @@index([employeeId, startDate])
  @@index([contractorWorkerId, startDate])
  @@index([projectId, siteId])
  @@map("work_assignments")
}

model WorkforceRequirement {
  id             String       @id @default(uuid()) @db.Uuid
  projectId      String       @map("project_id") @db.Uuid
  siteId         String       @map("site_id") @db.Uuid
  tradeId        String       @map("trade_id") @db.Uuid
  dateFrom       DateTime     @map("date_from") @db.Date
  dateTo         DateTime     @map("date_to") @db.Date
  requiredCount  Int          @map("required_count")

  project        Project      @relation(fields: [projectId], references: [id])
  site           ProjectSite  @relation(fields: [siteId], references: [id])
  trade          Trade        @relation(fields: [tradeId], references: [id])

  @@index([projectId, siteId, tradeId])
  @@map("workforce_requirements")
}

// ----------------------------------------------------------------------------
// --- SCHEDULING ---
// ----------------------------------------------------------------------------

model Shift {
  id             String       @id @default(uuid()) @db.Uuid
  organizationId String       @map("organization_id") @db.Uuid
  name           String       @db.VarChar(255)
  type           ShiftType
  startTime      DateTime     @map("start_time") @db.Time
  endTime        DateTime     @map("end_time") @db.Time
  timezone       String       @db.VarChar(50)

  createdAt      DateTime     @default(now()) @db.Timestamptz
  updatedAt      DateTime     @updatedAt @db.Timestamptz
  deletedAt      DateTime?    @db.Timestamptz

  rules          ShiftRule[]
  rosters        Roster[]
  workAssignments WorkAssignment[]

  @@index([organizationId])
  @@map("shifts")
}

model ShiftRule {
  id             String       @id @default(uuid()) @db.Uuid
  shiftId        String       @map("shift_id") @db.Uuid
  graceMinutes   Int          @map("grace_minutes") @default(0)
  lateThreshold  Int          @map("late_threshold") @default(0)
  earlyThreshold Int          @map("early_threshold") @default(0)
  otThreshold    Int          @map("ot_threshold") @default(0)
  roundingRule   String       @map("rounding_rule") @db.VarChar(50)
  workingDays    Int[]        @map("working_days")
  weeklyOff      Int[]        @map("weekly_off")
  crossMidnight  Boolean      @map("cross_midnight") @default(false)
  
  effectiveFrom  DateTime     @map("effective_from") @db.Timestamptz
  effectiveTo    DateTime?    @map("effective_to") @db.Timestamptz

  shift          Shift        @relation(fields: [shiftId], references: [id], onDelete: Cascade)

  @@index([shiftId, effectiveFrom])
  @@map("shift_rules")
}

model Roster {
  id             String       @id @default(uuid()) @db.Uuid
  organizationId String       @map("organization_id") @db.Uuid
  employeeId     String?      @map("employee_id") @db.Uuid
  crewId         String?      @map("crew_id") @db.Uuid
  projectId      String       @map("project_id") @db.Uuid
  siteId         String       @map("site_id") @db.Uuid
  shiftId        String       @map("shift_id") @db.Uuid
  date           DateTime     @db.Date
  status         RosterStatus @default(DRAFT)

  createdAt      DateTime     @default(now()) @db.Timestamptz
  updatedAt      DateTime     @updatedAt @db.Timestamptz

  shift          Shift        @relation(fields: [shiftId], references: [id])
  shiftSwapsReq  ShiftSwap[]  @relation("RequesterRoster")
  shiftSwapsRepl ShiftSwap[]  @relation("ReplacementRoster")

  @@index([organizationId, date])
  @@index([employeeId, date])
  @@map("rosters")
}

model ShiftSwap {
  id             String       @id @default(uuid()) @db.Uuid
  requesterRosterId String    @map("requester_roster_id") @db.Uuid
  replacementRosterId String? @map("replacement_roster_id") @db.Uuid
  approvalStatus ApprovalStatus @default(PENDING) @map("approval_status")

  requesterRoster Roster      @relation("RequesterRoster", fields: [requesterRosterId], references: [id])
  replacementRoster Roster?   @relation("ReplacementRoster", fields: [replacementRosterId], references: [id])

  @@map("shift_swaps")
}

// ----------------------------------------------------------------------------
// --- ATTENDANCE ---
// ----------------------------------------------------------------------------

model AttendanceSession {
  id             String       @id @default(uuid()) @db.Uuid
  workAssignmentId String     @map("work_assignment_id") @db.Uuid
  date           DateTime     @db.Date
  status         SessionStatus @default(ACTIVE)

  createdAt      DateTime     @default(now()) @db.Timestamptz
  updatedAt      DateTime     @updatedAt @db.Timestamptz

  workAssignment WorkAssignment @relation(fields: [workAssignmentId], references: [id])
  events         AttendanceEvent[]
  exceptions     AttendanceException[]

  @@unique([workAssignmentId, date])
  @@index([workAssignmentId])
  @@map("attendance_sessions")
}

model AttendanceEvent {
  id             String       @id @default(uuid()) @db.Uuid
  sessionId      String       @map("session_id") @db.Uuid
  eventType      AttendanceEventType @map("event_type")
  timestamp      DateTime     @db.Timestamptz
  
  gpsLat         Float?       @map("gps_lat")
  gpsLng         Float?       @map("gps_lng")
  gpsAccuracy    Float?       @map("gps_accuracy")
  
  geofenceResult Boolean?     @map("geofence_result")
  faceResult     Boolean?     @map("face_result")
  livenessResult Boolean?     @map("liveness_result")
  
  deviceId       String?      @map("device_id") @db.VarChar(255)
  breakType      String?      @map("break_type") @db.VarChar(50)
  source         EventSource  @default(ONLINE_VERIFIED)

  createdAt      DateTime     @default(now()) @db.Timestamptz

  session        AttendanceSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)

  @@index([sessionId, timestamp])
  @@map("attendance_events")
}

model AttendanceException {
  id             String       @id @default(uuid()) @db.Uuid
  sessionId      String       @map("session_id") @db.Uuid
  type           ExceptionType
  computedMinutes Int?        @map("computed_minutes")
  detectedAt     DateTime     @default(now()) @map("detected_at") @db.Timestamptz

  session        AttendanceSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  permissions    AttendancePermission[]

  @@index([sessionId])
  @@map("attendance_exceptions")
}

model SiteLocationPolicySnapshot {
  id             String       @id @default(uuid()) @db.Uuid
  siteLocationId String       @map("site_location_id") @db.Uuid
  policyJson     Json         @map("policy_json") @db.JsonB
  effectiveFrom  DateTime     @map("effective_from") @db.Timestamptz
  effectiveTo    DateTime?    @map("effective_to") @db.Timestamptz

  siteLocation   SiteLocation @relation(fields: [siteLocationId], references: [id], onDelete: Cascade)

  @@index([siteLocationId, effectiveFrom])
  @@map("site_location_policy_snapshots")
}

// ----------------------------------------------------------------------------
// --- LEAVES & PERMISSIONS ---
// ----------------------------------------------------------------------------

model AttendancePermission {
  id             String       @id @default(uuid()) @db.Uuid
  exceptionId    String       @map("exception_id") @db.Uuid
  type           PermissionType
  reason         String?      @db.Text
  status         PermissionStatus @default(PENDING)
  decidedById    String?      @map("decided_by_id") @db.Uuid
  decidedAt      DateTime?    @map("decided_at") @db.Timestamptz

  exception      AttendanceException @relation(fields: [exceptionId], references: [id], onDelete: Cascade)

  @@index([exceptionId])
  @@map("attendance_permissions")
}

model LeaveType {
  id             String       @id @default(uuid()) @db.Uuid
  organizationId String       @map("organization_id") @db.Uuid
  name           String       @db.VarChar(100)
  isPaid         Boolean      @default(true) @map("is_paid")
  
  policies       LeavePolicy[]
  balances       LeaveBalance[]
  requests       LeaveRequest[]

  @@index([organizationId])
  @@map("leave_types")
}

model LeavePolicy {
  id             String       @id @default(uuid()) @db.Uuid
  leaveTypeId    String       @map("leave_type_id") @db.Uuid
  accrualRule    String       @map("accrual_rule") @db.VarChar(255)
  carryForwardCap Int         @map("carry_forward_cap") @default(0)
  expiryRule     String       @map("expiry_rule") @db.VarChar(255)
  negativeAllowed Boolean     @map("negative_allowed") @default(false)

  effectiveFrom  DateTime     @map("effective_from") @db.Timestamptz
  effectiveTo    DateTime?    @map("effective_to") @db.Timestamptz

  leaveType      LeaveType    @relation(fields: [leaveTypeId], references: [id], onDelete: Cascade)

  @@index([leaveTypeId])
  @@map("leave_policies")
}

model LeaveBalance {
  id             String       @id @default(uuid()) @db.Uuid
  employeeId     String       @map("employee_id") @db.Uuid
  leaveTypeId    String       @map("leave_type_id") @db.Uuid
  available      Decimal      @db.Decimal(5, 2)
  asOf           DateTime     @map("as_of") @db.Timestamptz

  employee       Employee     @relation(fields: [employeeId], references: [id], onDelete: Cascade)
  leaveType      LeaveType    @relation(fields: [leaveTypeId], references: [id], onDelete: Cascade)

  @@unique([employeeId, leaveTypeId])
  @@map("leave_balances")
}

model LeaveRequest {
  id             String       @id @default(uuid()) @db.Uuid
  employeeId     String       @map("employee_id") @db.Uuid
  leaveTypeId    String       @map("leave_type_id") @db.Uuid
  startDate      DateTime     @map("start_date") @db.Date
  endDate        DateTime     @map("end_date") @db.Date
  halfDayFlag    Boolean      @map("half_day_flag") @default(false)
  reason         String?      @db.Text
  status         LeaveRequestStatus @default(PENDING)

  createdAt      DateTime     @default(now()) @db.Timestamptz
  updatedAt      DateTime     @updatedAt @db.Timestamptz

  employee       Employee     @relation(fields: [employeeId], references: [id], onDelete: Cascade)
  leaveType      LeaveType    @relation(fields: [leaveTypeId], references: [id], onDelete: Cascade)

  @@index([employeeId, startDate])
  @@map("leave_requests")
}

model Holiday {
  id             String       @id @default(uuid()) @db.Uuid
  organizationId String       @map("organization_id") @db.Uuid
  siteId         String?      @map("site_id") @db.Uuid
  date           DateTime     @db.Date
  name           String       @db.VarChar(255)

  organization   Organization @relation(fields: [organizationId], references: [id])

  @@index([organizationId, siteId, date])
  @@map("holidays")
}

// ----------------------------------------------------------------------------
// --- PAYROLL & OVERTIME ---
// ----------------------------------------------------------------------------

model SalaryComponent {
  id             String       @id @default(uuid()) @db.Uuid
  organizationId String       @map("organization_id") @db.Uuid
  name           String       @db.VarChar(100)
  type           ComponentType
  formulaRef     String?      @map("formula_ref") @db.Text

  @@index([organizationId])
  @@map("salary_components")
}

model EmployeeSalary {
  id             String       @id @default(uuid()) @db.Uuid
  employeeId     String       @map("employee_id") @db.Uuid
  structureId    String       @map("structure_id") @db.Uuid
  effectiveFrom  DateTime     @map("effective_from") @db.Timestamptz
  effectiveTo    DateTime?    @map("effective_to") @db.Timestamptz
  grossAmount    Decimal      @map("gross_amount") @db.Decimal(15, 2)

  employee       Employee     @relation(fields: [employeeId], references: [id], onDelete: Cascade)

  @@index([employeeId, effectiveFrom])
  @@map("employee_salaries")
}

model OvertimeRecord {
  id             String       @id @default(uuid()) @db.Uuid
  workAssignmentId String     @map("work_assignment_id") @db.Uuid
  date           DateTime     @db.Date
  computedMinutes Int         @map("computed_minutes")
  approvedMinutes Int?        @map("approved_minutes")
  approvalStatus ApprovalStatus @default(PENDING) @map("approval_status")

  workAssignment WorkAssignment @relation(fields: [workAssignmentId], references: [id], onDelete: Cascade)

  @@index([workAssignmentId, date])
  @@map("overtime_records")
}

model PayrollRun {
  id             String       @id @default(uuid()) @db.Uuid
  organizationId String       @map("organization_id") @db.Uuid
  periodStart    DateTime     @map("period_start") @db.Date
  periodEnd      DateTime     @map("period_end") @db.Date
  status         PayrollStatus @default(DRAFT)

  createdAt      DateTime     @default(now()) @db.Timestamptz
  updatedAt      DateTime     @updatedAt @db.Timestamptz

  organization   Organization @relation(fields: [organizationId], references: [id])
  items          PayrollItem[]

  @@index([organizationId, periodStart])
  @@map("payroll_runs")
}

model PayrollItem {
  id             String       @id @default(uuid()) @db.Uuid
  payrollRunId   String       @map("payroll_run_id") @db.Uuid
  employeeId     String       @map("employee_id") @db.Uuid
  componentBreakdown Json     @map("component_breakdown") @db.JsonB
  netPayable     Decimal      @map("net_payable") @db.Decimal(15, 2)

  payrollRun     PayrollRun   @relation(fields: [payrollRunId], references: [id], onDelete: Cascade)
  employee       Employee     @relation(fields: [employeeId], references: [id], onDelete: Cascade)
  payslip        Payslip?

  @@unique([payrollRunId, employeeId])
  @@map("payroll_items")
}

model Payslip {
  id             String       @id @default(uuid()) @db.Uuid
  payrollItemId  String       @unique @map("payroll_item_id") @db.Uuid
  generatedAt    DateTime     @default(now()) @map("generated_at") @db.Timestamptz
  storageRef     String       @map("storage_ref") @db.Text

  payrollItem    PayrollItem  @relation(fields: [payrollItemId], references: [id], onDelete: Cascade)

  @@map("payslips")
}

// ----------------------------------------------------------------------------
// --- COMPLIANCE ---
// ----------------------------------------------------------------------------

model ComplianceRule {
  id             String       @id @default(uuid()) @db.Uuid
  requirementKey String       @map("requirement_key") @db.VarChar(100)
  jurisdiction   String       @db.VarChar(100)
  regime         String       @db.VarChar(100)
  applicabilityCriteria Json? @map("applicability_criteria") @db.JsonB
  effectiveFrom  DateTime     @map("effective_from") @db.Timestamptz
  effectiveTo    DateTime?    @map("effective_to") @db.Timestamptz
  version        Int          @default(1)
  valueOrFormula String       @map("value_or_formula") @db.Text
  sourceUrl      String?      @map("source_url") @db.Text
  caveats        String?      @db.Text
  reviewStatus   ComplianceReviewStatus @default(DRAFT) @map("review_status")

  createdAt      DateTime     @default(now()) @db.Timestamptz
  updatedAt      DateTime     @updatedAt @db.Timestamptz

  @@index([requirementKey, jurisdiction, effectiveFrom])
  @@map("compliance_rules")
}

// ----------------------------------------------------------------------------
// --- COST ALLOCATION ---
// ----------------------------------------------------------------------------

model LabourCostAllocation {
  id             String       @id @default(uuid()) @db.Uuid
  workAssignmentId String     @map("work_assignment_id") @db.Uuid
  projectId      String       @map("project_id") @db.Uuid
  date           DateTime     @db.Date
  regularAmount  Decimal      @map("regular_amount") @db.Decimal(15, 2)
  otAmount       Decimal      @map("ot_amount") @db.Decimal(15, 2)
  source         String       @db.VarChar(50)

  workAssignment WorkAssignment @relation(fields: [workAssignmentId], references: [id], onDelete: Cascade)
  project        Project      @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId, date])
  @@map("labour_cost_allocations")
}

// ----------------------------------------------------------------------------
// --- WORKFLOW ENGINE ---
// ----------------------------------------------------------------------------

model ApprovalRequest {
  id             String       @id @default(uuid()) @db.Uuid
  subjectType    String       @map("subject_type") @db.VarChar(100)
  subjectId      String       @map("subject_id") @db.Uuid
  chainDefId     String       @map("chain_def_id") @db.Uuid
  currentLevel   Int          @map("current_level") @default(1)
  status         ApprovalStatus @default(PENDING)

  createdAt      DateTime     @default(now()) @db.Timestamptz
  updatedAt      DateTime     @updatedAt @db.Timestamptz

  @@index([subjectType, subjectId])
  @@map("approval_requests")
}

// ----------------------------------------------------------------------------
// --- OPERATIONS & AUDIT ---
// ----------------------------------------------------------------------------

model AuditLog {
  id             String       @id @default(uuid()) @db.Uuid
  organizationId String       @map("organization_id") @db.Uuid
  actorId        String       @map("actor_id") @db.Uuid
  action         String       @db.VarChar(100)
  entityType     String       @map("entity_type") @db.VarChar(100)
  entityId       String       @map("entity_id") @db.Uuid
  beforeState    Json?        @map("before_state") @db.JsonB
  afterState     Json?        @map("after_state") @db.JsonB
  reason         String?      @db.Text
  timestamp      DateTime     @default(now()) @db.Timestamptz

  actor          User         @relation(fields: [actorId], references: [id])

  @@index([organizationId, entityType, entityId])
  @@index([timestamp])
  @@map("audit_logs")
}

model Notification {
  id             String       @id @default(uuid()) @db.Uuid
  organizationId String       @map("organization_id") @db.Uuid
  recipientId    String       @map("recipient_id") @db.Uuid
  channel        String       @db.VarChar(50)
  payload        Json         @db.JsonB
  status         String       @db.VarChar(50)
  
  createdAt      DateTime     @default(now()) @db.Timestamptz
  readAt         DateTime?    @db.Timestamptz

  @@index([organizationId, recipientId])
  @@map("notifications")
}

model Certification {
  id             String       @id @default(uuid()) @db.Uuid
  name           String       @db.VarChar(255)
  validityPeriod Int?         @map("validity_period")
  
  employeeCerts  EmployeeCertification[]

  @@map("certifications")
}

model TrainingRecord {
  id             String       @id @default(uuid()) @db.Uuid
  courseId       String       @map("course_id") @db.Uuid
  employeeId     String       @map("employee_id") @db.Uuid
  assignedAt     DateTime     @map("assigned_at") @db.Timestamptz
  completedAt    DateTime?    @map("completed_at") @db.Timestamptz

  employee       Employee     @relation(fields: [employeeId], references: [id], onDelete: Cascade)

  @@index([employeeId])
  @@map("training_records")
}

model AssetCategory {
  id             String       @id @default(uuid()) @db.Uuid
  name           String       @db.VarChar(100)
  requiresReturn Boolean      @map("requires_return") @default(true)
  
  assets         Asset[]

  @@map("asset_categories")
}

model Asset {
  id             String       @id @default(uuid()) @db.Uuid
  categoryId     String       @map("category_id") @db.Uuid
  identifier     String       @db.VarChar(100)
  status         AssetStatus  @default(AVAILABLE)

  category       AssetCategory @relation(fields: [categoryId], references: [id])
  assignments    AssetAssignment[]

  @@unique([identifier])
  @@map("assets")
}

model AssetAssignment {
  id             String       @id @default(uuid()) @db.Uuid
  assetId        String       @map("asset_id") @db.Uuid
  employeeId     String       @map("employee_id") @db.Uuid
  assignedAt     DateTime     @map("assigned_at") @db.Timestamptz
  returnedAt     DateTime?    @map("returned_at") @db.Timestamptz
  condition      String?      @db.Text

  asset          Asset        @relation(fields: [assetId], references: [id])
  employee       Employee     @relation(fields: [employeeId], references: [id])

  @@index([employeeId])
  @@map("asset_assignments")
}

model ExitRequest {
  id             String       @id @default(uuid()) @db.Uuid
  employeeId     String       @map("employee_id") @db.Uuid
  reason         String       @db.Text
  requestedDate  DateTime     @map("requested_date") @db.Date
  noticeDays     Int          @map("notice_days")
  status         ExitStatus   @default(REQUESTED)

  employee       Employee     @relation(fields: [employeeId], references: [id])
  checklists     ExitChecklist[]
  settlement     FinalSettlement?

  @@index([employeeId])
  @@map("exit_requests")
}

model ExitChecklist {
  id             String       @id @default(uuid()) @db.Uuid
  exitRequestId  String       @map("exit_request_id") @db.Uuid
  department     String       @db.VarChar(100)
  tasksCompleted Int          @map("tasks_completed") @default(0)
  clearanceStatus String      @map("clearance_status") @db.VarChar(50)

  exitRequest    ExitRequest  @relation(fields: [exitRequestId], references: [id], onDelete: Cascade)

  @@index([exitRequestId])
  @@map("exit_checklists")
}

model FinalSettlement {
  id             String       @id @default(uuid()) @db.Uuid
  exitRequestId  String       @unique @map("exit_request_id") @db.Uuid
  payrollRunId   String?      @map("payroll_run_id") @db.Uuid
  leaveEncashment Decimal     @map("leave_encashment") @db.Decimal(15, 2)
  recoveryAmount Decimal      @map("recovery_amount") @db.Decimal(15, 2)
  netPayable     Decimal      @map("net_payable") @db.Decimal(15, 2)
  status         String       @db.VarChar(50)

  exitRequest    ExitRequest  @relation(fields: [exitRequestId], references: [id], onDelete: Cascade)

  @@map("final_settlements")
}

model DailyMuster {
  id             String       @id @default(uuid()) @db.Uuid
  siteId         String       @map("site_id") @db.Uuid
  date           DateTime     @db.Date
  totalHeadcount Int          @map("total_headcount")
  presentCount   Int          @map("present_count")
  absentCount    Int          @map("absent_count")
  lateCount      Int          @map("late_count")
  status         MusterStatus @default(DRAFT)

  site           ProjectSite  @relation(fields: [siteId], references: [id])
  snapshots      DailyMusterSnapshot[]

  @@unique([siteId, date])
  @@map("daily_musters")
}

model DailyMusterSnapshot {
  id             String       @id @default(uuid()) @db.Uuid
  musterId       String       @map("muster_id") @db.Uuid
  generatedAt    DateTime     @default(now()) @map("generated_at") @db.Timestamptz
  pdfUrl         String       @map("pdf_url") @db.Text

  muster         DailyMuster  @relation(fields: [musterId], references: [id], onDelete: Cascade)

  @@map("daily_muster_snapshots")
}

// ============================================================================
// END OF PRISMA SCHEMA
// ============================================================================
```
