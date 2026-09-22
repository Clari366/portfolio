import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { OrganizationsModule } from './organizations/organizations.module.js';
import { ContractorsModule } from './contractors/contractors.module.js';
import { EmployeesModule } from './employees/employees.module.js';
import { ProjectsModule } from './projects/projects.module.js';
import { ShiftsModule } from './shifts/shifts.module.js';
import { AttendanceModule } from './attendance/attendance.module.js';
import { VerificationModule } from './verification/verification.module.js';
import { ExceptionsModule } from './exceptions/exceptions.module.js';
import { LeaveModule } from './leave/leave.module.js';
import { PayrollModule } from './payroll/payroll.module.js';
import { PlanningModule } from './planning/planning.module.js';
import { DocumentsModule } from './documents/documents.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { ComplianceModule } from './compliance/compliance.module.js';
import { CommonModule } from './common/common.module.js';
import { SalaryModule } from './salary/salary.module.js';
// V1 Completeness — New Modules
import { BranchesModule } from './branches/branches.module.js';
import { OnboardingModule } from './onboarding/onboarding.module.js';
import { AuditModule } from './audit/audit.module.js';
import { MusterModule } from './muster/muster.module.js';
import { HolidaysModule } from './holidays/holidays.module.js';
import { AssetsModule } from './assets/assets.module.js';
import { OffboardingModule } from './offboarding/offboarding.module.js';
// V2 Modules
import { ApprovalsModule } from './approvals/approvals.module.js';
import { ShiftSwapModule } from './shift-swap/shift-swap.module.js';
import { TrainingModule } from './training/training.module.js';
import { CertificationsModule } from './certifications/certifications.module.js';
import { PlatformModule } from './platform/platform.module.js';
import { WorkAssignmentsModule } from './work-assignments/work-assignments.module.js';
import { LocationsModule } from './locations/locations.module.js';
import { OvertimeModule } from './overtime/overtime.module.js';

@Module({
  imports: [
    CommonModule,
    PrismaModule,
    PlatformModule,
    AuthModule,
    OrganizationsModule,
    ContractorsModule,
    EmployeesModule,
    ProjectsModule,
    ShiftsModule,
    AttendanceModule,
    VerificationModule,
    ExceptionsModule,
    LeaveModule,
    PayrollModule,
    PlanningModule,
    DocumentsModule,
    NotificationsModule,
    ComplianceModule,
    SalaryModule,
    // V1 Completeness — New Modules
    BranchesModule,
    OnboardingModule,
    AuditModule,
    MusterModule,
    HolidaysModule,
    AssetsModule,
    OffboardingModule,
    // V2 Modules
    ApprovalsModule,
    ShiftSwapModule,
    TrainingModule,
    CertificationsModule,
    // 2025 Construction Backbone Modules
    WorkAssignmentsModule,
    LocationsModule,
    OvertimeModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
