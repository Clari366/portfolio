import { Controller, Get, Post, Patch, Body, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { ComplianceService } from './compliance.service.js';
import { StatutoryRulesService } from './statutory-rules.service.js';
import type { WageComponentsInput } from './statutory-rules.service.js';

@Controller('compliance')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
export class ComplianceController {
  constructor(
    private readonly complianceService: ComplianceService,
    private readonly statutoryRulesService: StatutoryRulesService,
  ) {}

  @Get('statutory-rules')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PAYROLL_ADMIN', 'FINANCE')
  getStatutoryRules(@CurrentTenant() orgId: string) {
    return this.statutoryRulesService.getActiveRules(orgId);
  }

  @Post('statutory-wages')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PAYROLL_ADMIN', 'FINANCE')
  calculateStatutoryWages(
    @CurrentTenant() orgId: string,
    @Body() wages: WageComponentsInput,
  ) {
    return this.statutoryRulesService.calculateStatutoryWages(orgId, wages);
  }

  @Get('summary')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PAYROLL_ADMIN', 'FINANCE')
  getComplianceSummary(@CurrentTenant() orgId: string) {
    return this.complianceService.getComplianceSummary(orgId);
  }

  @Get('rules')
  @Roles('OWNER', 'HR_ADMIN', 'PAYROLL_ADMIN')
  getRules(@CurrentTenant() orgId: string) {
    return this.complianceService.getRules(orgId);
  }

  @Patch('rules')
  @Roles('OWNER', 'HR_ADMIN')
  updateRule(
    @CurrentTenant() orgId: string,
    @Body() body: { ruleKey: string; ruleValue: string; description?: string }
  ) {
    return this.complianceService.updateRule(orgId, body.ruleKey, body.ruleValue, body.description);
  }

  @Post('check-wage')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER')
  checkMinimumWage(
    @CurrentTenant() orgId: string,
    @Body() body: { dailyRate: number; state?: string; skillLevel?: string }
  ) {
    return this.complianceService.validateMinimumWage(body.dailyRate, body.state, body.skillLevel);
  }

  @Post('calculate-deductions')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PAYROLL_ADMIN', 'FINANCE')
  async calculateDeductions(
    @CurrentTenant() orgId: string,
    @Body() body: { grossMonthlySalary: number; state?: string; annualIncome?: number }
  ) {
    const rates = await this.complianceService.getRates(orgId);
    const gross = body.grossMonthlySalary;
    const epf = this.complianceService.calculateEPF(gross * 0.5, rates);
    const esi = this.complianceService.calculateESI(gross, rates);
    const pt = this.complianceService.calculateProfessionalTax(gross, body.state);
    const tds = body.annualIncome ? this.complianceService.calculateTDS(body.annualIncome) : 0;

    const totalEmployeeDeductions = epf.employee + esi.employee + pt + tds;
    const netTakeHome = gross - totalEmployeeDeductions;
    const totalEmployerCost = gross + epf.employer + esi.employer;

    return {
      grossSalary: gross,
      deductions: {
        epfEmployee: Math.round(epf.employee),
        epfEmployer: Math.round(epf.employer),
        esiEmployee: Math.round(esi.employee),
        esiEmployer: Math.round(esi.employer),
        professionalTax: pt,
        monthlyTds: Math.round(tds),
        totalEmployeeDeductions: Math.round(totalEmployeeDeductions),
      },
      netTakeHome: Math.round(netTakeHome),
      totalEmployerCost: Math.round(totalEmployerCost),
    };
  }

  @Post('calculate-overtime')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR')
  async calculateOvertime(
    @CurrentTenant() orgId: string,
    @Body() body: { dailyRate: number; overtimeMinutes: number }
  ) {
    const rates = await this.complianceService.getRates(orgId);
    const amount = this.complianceService.calculateOvertimePay(body.dailyRate, body.overtimeMinutes, rates);
    return {
      dailyRate: body.dailyRate,
      overtimeMinutes: body.overtimeMinutes,
      multiplier: rates.overtimeMultiplier,
      overtimePay: Math.round(amount),
    };
  }
}
