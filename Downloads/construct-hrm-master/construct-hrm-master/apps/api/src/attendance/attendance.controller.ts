import { Controller, Get, Post, Body, Query, Param, UseGuards, Req, ForbiddenException } from '@nestjs/common';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { AttendanceService } from './attendance.service.js';
import { AttendanceProcessorService } from './attendance-processor.service.js';
import { AuthGuard } from '@nestjs/passport';
import { PrismaService } from '../prisma/prisma.service.js';

@Controller('attendance')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
export class AttendanceController {
  constructor(
    private readonly attendanceService: AttendanceService,
    private readonly attendanceProcessor: AttendanceProcessorService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('punch/:employeeId')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'SITE_MANAGER', 'SUPERVISOR', 'EMPLOYEE', 'WORKER')
  async punch(
    @CurrentTenant() orgId: string, 
    @Param('employeeId') employeeId: string, 
    @Body() punchData: any,
    @Req() req: any,
  ) {
    // Anti-spoofing check: Workers can only record punches for their own profile
    if (req.userRole === 'EMPLOYEE' && req.user?.id) {
      const emp = await this.prisma.employee.findFirst({
        where: { id: employeeId, organizationId: orgId },
      });
      if (!emp || emp.userId !== req.user.id) {
        throw new ForbiddenException('Access denied. You can only record punches for your own worker account.');
      }
    }

    return this.attendanceService.punch(orgId, employeeId, punchData);
  }

  @Get('daily')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR', 'CONTRACTOR', 'EMPLOYEE')
  getDailyAttendance(
    @CurrentTenant() orgId: string,
    @Query('date') date: string
  ) {
    return this.attendanceService.getDailyAttendance(orgId, date);
  }

  @Get('calendar')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR', 'CONTRACTOR', 'EMPLOYEE')
  getCalendarAttendance(
    @CurrentTenant() orgId: string,
    @Query('month') month?: string,
    @Query('employeeId') employeeId?: string,
    @Query('projectId') projectId?: string,
    @Query('siteId') siteId?: string,
  ) {
    return this.attendanceService.getCalendarAttendance(orgId, {
      month,
      employeeId,
      projectId,
      siteId,
    });
  }

  @Get('muster-summary')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR')
  getMusterSummary(
    @CurrentTenant() orgId: string,
    @Query('date') date: string
  ) {
    const targetDate = date || new Date().toISOString().split('T')[0];
    return this.attendanceService.getMusterSummary(orgId, targetDate);
  }

  @Get('export')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PAYROLL_ADMIN', 'FINANCE', 'PROJECT_MANAGER')
  exportMuster(
    @CurrentTenant() orgId: string,
    @Query('date') date?: string,
    @Query('format') format?: 'csv' | 'json'
  ) {
    return this.attendanceService.exportMuster(orgId, date, format || 'json');
  }

  @Get('bocw/form-d')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PAYROLL_ADMIN', 'FINANCE')
  getBOCWFormD(
    @CurrentTenant() orgId: string,
    @Query('month') month?: string,
    @Query('year') year?: string,
    @Query('projectId') projectId?: string
  ) {
    return this.attendanceService.getBOCWFormD(orgId, month, year, projectId);
  }

  @Get('punches/:employeeId')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR', 'EMPLOYEE')
  async getPunches(
    @CurrentTenant() orgId: string,
    @Param('employeeId') employeeId: string,
    @Query('date') date: string,
    @Req() req: any,
  ) {
    if (req.userRole === 'EMPLOYEE' && req.user?.id) {
      const emp = await this.prisma.employee.findFirst({
        where: { id: employeeId, organizationId: orgId },
      });
      if (!emp || emp.userId !== req.user.id) {
        throw new ForbiddenException('Access denied. You can only view punches for your own worker account.');
      }
    }

    return this.attendanceService.getPunches(orgId, employeeId, date);
  }

  @Post('process-day')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'SITE_MANAGER')
  processDay(
    @CurrentTenant() orgId: string,
    @Body() body: { date: string }
  ) {
    return this.attendanceProcessor.processDay(orgId, body.date);
  }

  @Post('process-range')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER')
  processRange(
    @CurrentTenant() orgId: string,
    @Body() body: { startDate: string; endDate: string }
  ) {
    return this.attendanceProcessor.processRange(orgId, body.startDate, body.endDate);
  }
}
