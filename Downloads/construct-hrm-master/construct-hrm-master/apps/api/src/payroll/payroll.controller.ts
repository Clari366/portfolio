import { Controller, Get, Post, Patch, Body, Param, UseGuards, Req } from '@nestjs/common';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { PayrollService } from './payroll.service.js';
import { AuthGuard } from '@nestjs/passport';

@Controller('payroll')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
export class PayrollController {
  constructor(private readonly payrollService: PayrollService) {}

  @Post('runs')
  @Roles('OWNER', 'HR_ADMIN', 'PAYROLL_ADMIN')
  generatePayroll(
    @CurrentTenant() orgId: string,
    @Body() data: { periodStart: string; periodEnd: string },
    @Req() req: any
  ) {
    const userId = req.user?.id || req.user?.sub;
    return this.payrollService.generatePayrollRun(orgId, data.periodStart, data.periodEnd, userId);
  }

  @Get('runs')
  @Roles('OWNER', 'HR_ADMIN', 'PAYROLL_ADMIN', 'FINANCE')
  getRuns(@CurrentTenant() orgId: string) {
    return this.payrollService.getPayrollRuns(orgId);
  }

  @Get('runs/:id')
  @Roles('OWNER', 'HR_ADMIN', 'PAYROLL_ADMIN', 'FINANCE')
  getRun(
    @CurrentTenant() orgId: string,
    @Param('id') id: string
  ) {
    return this.payrollService.getPayrollRun(orgId, id);
  }

  @Get('bocw/form-t/:id')
  @Roles('OWNER', 'HR_ADMIN', 'PAYROLL_ADMIN', 'FINANCE')
  getBOCWFormT(
    @CurrentTenant() orgId: string,
    @Param('id') id: string
  ) {
    return this.payrollService.getBOCWFormT(orgId, id);
  }

  @Get('advances')
  @Roles('OWNER', 'HR_ADMIN', 'PAYROLL_ADMIN', 'FINANCE')
  getAdvances(@CurrentTenant() orgId: string) {
    return this.payrollService.getAdvances(orgId);
  }

  @Post('advances')
  @Roles('OWNER', 'HR_ADMIN', 'PAYROLL_ADMIN')
  createAdvance(
    @CurrentTenant() orgId: string,
    @Body() data: { employeeId: string; amount: number; reason: string }
  ) {
    return this.payrollService.createAdvance(orgId, data.employeeId, data.amount, data.reason);
  }

  @Patch('advances/:id/approve')
  @Roles('OWNER', 'HR_ADMIN', 'PAYROLL_ADMIN')
  approveAdvance(
    @CurrentTenant() orgId: string,
    @Param('id') id: string
  ) {
    return this.payrollService.approveAdvance(orgId, id);
  }

  @Patch('runs/:id/status')
  @Roles('OWNER', 'HR_ADMIN', 'PAYROLL_ADMIN')
  transitionStatus(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body() data: { status: string },
    @Req() req: any
  ) {
    const userId = req.user?.id || req.user?.sub;
    return this.payrollService.transitionPayrollStatus(orgId, id, data.status, userId);
  }
}
