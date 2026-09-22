import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface WageComponentsInput {
  basicWage: number;
  hra?: number;
  conveyance?: number;
  siteAllowance?: number;
  specialAllowance?: number;
  otherAllowances?: number;
  dailyRate?: number;
  workingDays?: number;
}

export interface StatutoryCalculationResult {
  declaredBasic: number;
  totalAllowances: number;
  grossWage: number;
  statutoryWageBase: number;
  isFiftyPercentRuleApplied: boolean;
  fiftyPercentAdjustmentAmount: number;
  epf: {
    isApplicable: boolean;
    wageBase: number;
    employeeContribution: number;
    employerContribution: number;
    ratePercentage: number;
  };
  esic: {
    isApplicable: boolean;
    wageBase: number;
    employeeContribution: number;
    employerContribution: number;
    employeeRatePercentage: number;
    employerRatePercentage: number;
  };
  overtime: {
    hourlyRateNormal: number;
    hourlyRateOvertime: number;
    multiplier: number;
  };
}

@Injectable()
export class StatutoryRulesService {
  constructor(private readonly prisma: PrismaService) {}

  async getActiveRules(organizationId: string, laborCode?: string) {
    return this.prisma.statutoryRule.findMany({
      where: {
        OR: [
          { organizationId },
          { organizationId: null },
        ],
        isActive: true,
        ...(laborCode ? { laborCode } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getRuleByCode(organizationId: string, code: string) {
    return this.prisma.statutoryRule.findFirst({
      where: {
        OR: [
          { organizationId, code },
          { organizationId: null, code },
        ],
        isActive: true,
      },
      orderBy: { organizationId: 'desc' }, // prioritize org-specific override
    });
  }

  /**
   * Evaluates wages against India's Four Labour Codes (effective Nov 2025)
   * Enforces Section 2(y) Code on Wages: 50% Basic Wage Threshold Rule
   */
  async calculateStatutoryWages(
    organizationId: string,
    wages: WageComponentsInput,
  ): Promise<StatutoryCalculationResult> {
    const epfRule = await this.getRuleByCode(organizationId, 'EPF_CENTRAL_2025');
    const esicRule = await this.getRuleByCode(organizationId, 'ESIC_CENTRAL_2025');
    const otRule = await this.getRuleByCode(organizationId, 'OT_CODE_ON_WAGES_2025');

    const basic = wages.basicWage || 0;
    const allowances =
      (wages.hra || 0) +
      (wages.conveyance || 0) +
      (wages.siteAllowance || 0) +
      (wages.specialAllowance || 0) +
      (wages.otherAllowances || 0);

    const gross = basic + allowances;

    // Code on Wages 2019 / 2025: Section 2(y) Fifty Percent Rule
    // If allowances exceed 50% of gross remuneration, the excess amount is deemed to be part of the basic wage base.
    let statutoryWageBase = basic;
    let isFiftyPercentRuleApplied = false;
    let fiftyPercentAdjustmentAmount = 0;

    const fiftyPercentWageRuleEnabled = epfRule?.fiftyPercentWageRuleEnabled ?? true;

    if (fiftyPercentWageRuleEnabled && gross > 0) {
      const allowedAllowancesCeiling = gross * 0.5;
      if (allowances > allowedAllowancesCeiling) {
        fiftyPercentAdjustmentAmount = allowances - allowedAllowancesCeiling;
        statutoryWageBase = basic + fiftyPercentAdjustmentAmount;
        isFiftyPercentRuleApplied = true;
      }
    }

    // EPF Calculation
    const epfEmployeeRate = epfRule?.employeeRate ? epfRule.employeeRate / 100 : 0.12;
    const epfEmployerRate = epfRule?.employerRate ? epfRule.employerRate / 100 : 0.12;
    const epfWageCeiling = epfRule?.wageCeiling ?? 15000;

    const epfWageBase = Math.min(statutoryWageBase, epfWageCeiling);
    const epfEmployee = Math.round(epfWageBase * epfEmployeeRate);
    const epfEmployer = Math.round(epfWageBase * epfEmployerRate);

    // ESIC Calculation
    const esicWageCeiling = esicRule?.wageCeiling ?? 21000;
    const isEsicApplicable = gross <= esicWageCeiling && gross > 0;
    const esicEmployeeRate = esicRule?.employeeRate ? esicRule.employeeRate / 100 : 0.0075;
    const esicEmployerRate = esicRule?.employerRate ? esicRule.employerRate / 100 : 0.0325;

    const esicEmployee = isEsicApplicable ? Math.round(gross * esicEmployeeRate) : 0;
    const esicEmployer = isEsicApplicable ? Math.round(gross * esicEmployerRate) : 0;

    // Overtime Calculation
    const otMultiplier = otRule?.overtimeMultiplier ?? 2.0;
    const normalDailyWage = wages.dailyRate || (gross > 0 ? gross / 26 : 500);
    const hourlyRateNormal = normalDailyWage / 8;
    const hourlyRateOvertime = hourlyRateNormal * otMultiplier;

    return {
      declaredBasic: basic,
      totalAllowances: allowances,
      grossWage: gross,
      statutoryWageBase,
      isFiftyPercentRuleApplied,
      fiftyPercentAdjustmentAmount,
      epf: {
        isApplicable: true,
        wageBase: epfWageBase,
        employeeContribution: epfEmployee,
        employerContribution: epfEmployer,
        ratePercentage: epfEmployeeRate * 100,
      },
      esic: {
        isApplicable: isEsicApplicable,
        wageBase: isEsicApplicable ? gross : 0,
        employeeContribution: esicEmployee,
        employerContribution: esicEmployer,
        employeeRatePercentage: esicEmployeeRate * 100,
        employerRatePercentage: esicEmployerRate * 100,
      },
      overtime: {
        hourlyRateNormal: Math.round(hourlyRateNormal * 100) / 100,
        hourlyRateOvertime: Math.round(hourlyRateOvertime * 100) / 100,
        multiplier: otMultiplier,
      },
    };
  }
}
