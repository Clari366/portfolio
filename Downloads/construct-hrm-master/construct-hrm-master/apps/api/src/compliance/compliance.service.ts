import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface ComplianceRateConfig {
  epfWageCeiling: number;
  epfEmployeeRate: number;
  epfEmployerRate: number;
  esiGrossCeiling: number;
  esiEmployeeRate: number;
  esiEmployerRate: number;
  overtimeMultiplier: number;
  minimumWageUnskilled: number;
  minimumWageSemiSkilled: number;
  minimumWageSkilled: number;
  minimumWageHighlySkilled: number;
}

// Default rates per Indian law FY 2025-26
const DEFAULT_RATES: ComplianceRateConfig = {
  epfWageCeiling: 15000,
  epfEmployeeRate: 0.12,
  epfEmployerRate: 0.13,
  esiGrossCeiling: 21000,
  esiEmployeeRate: 0.0075,
  esiEmployerRate: 0.0325,
  overtimeMultiplier: 2,
  minimumWageUnskilled: 178,
  minimumWageSemiSkilled: 200,
  minimumWageSkilled: 250,
  minimumWageHighlySkilled: 300,
};

@Injectable()
export class ComplianceService {
  private readonly logger = new Logger(ComplianceService.name);
  private rateCache: Record<string, ComplianceRateConfig> = {};

  constructor(private prisma: PrismaService) {}

  /**
   * Load compliance rates from ComplianceRule table for the org.
   * Falls back to statutory defaults if not configured.
   */
  async getRates(organizationId?: string): Promise<ComplianceRateConfig> {
    if (organizationId && this.rateCache[organizationId]) {
      return this.rateCache[organizationId];
    }

    const rates = { ...DEFAULT_RATES };

    if (organizationId) {
      try {
        const rules = await this.prisma.complianceRule.findMany({
          where: { organizationId, isActive: true },
        });
        for (const rule of rules) {
          const key = rule.code as keyof ComplianceRateConfig;
          if (key in rates && typeof rates[key] === 'number') {
            try {
              const parsed = JSON.parse(rule.parameters);
              rates[key] = typeof parsed.value === 'number' ? parsed.value : parseFloat(parsed.value ?? rule.parameters);
            } catch {
              rates[key] = parseFloat(rule.parameters);
            }
          }
        }
        this.rateCache[organizationId] = rates;
      } catch {
        // ComplianceRule table may not exist yet — use defaults
        this.logger.warn(`Could not load compliance rules for org ${organizationId}, using defaults`);
      }
    }

    return rates;
  }

  /**
   * Invalidate cached rates (call after updating rules)
   */
  invalidateCache(organizationId: string) {
    delete this.rateCache[organizationId];
  }

  /**
   * EPF Calculation — reads rates from config
   */
  calculateEPF(basicPlusDA: number, orgRates?: ComplianceRateConfig): { employee: number; employer: number } {
    const rates = orgRates || DEFAULT_RATES;
    const epfWage = Math.min(basicPlusDA, rates.epfWageCeiling);
    const employee = epfWage * rates.epfEmployeeRate;
    const employer = epfWage * rates.epfEmployerRate;
    return { employee, employer };
  }

  /**
   * ESI Calculation — reads rates from config
   */
  calculateESI(grossSalary: number, orgRates?: ComplianceRateConfig): { employee: number; employer: number } {
    const rates = orgRates || DEFAULT_RATES;
    if (grossSalary > rates.esiGrossCeiling) {
      return { employee: 0, employer: 0 };
    }
    return {
      employee: grossSalary * rates.esiEmployeeRate,
      employer: grossSalary * rates.esiEmployerRate,
    };
  }

  /**
   * Professional Tax (simplified - major states)
   */
  calculateProfessionalTax(grossSalary: number, state?: string): number {
    const st = state?.toLowerCase() || 'karnataka';
    const stateRules: Record<string, { threshold: number; amount: number; febAmount?: number }> = {
      karnataka: { threshold: 15000, amount: 200 },
      maharashtra: { threshold: 10000, amount: 200, febAmount: 300 },
      'west bengal': { threshold: 10000, amount: 150 },
      'tamil nadu': { threshold: 21000, amount: 208 },
      telangana: { threshold: 15000, amount: 200 },
      'andhra pradesh': { threshold: 15000, amount: 200 },
      gujarat: { threshold: 12000, amount: 200 },
      'madhya pradesh': { threshold: 18750, amount: 208 },
      rajasthan: { threshold: 12000, amount: 150 },
      kerala: { threshold: 11999, amount: 200 },
    };

    const rule = stateRules[st];
    if (!rule) return 0;
    return grossSalary > rule.threshold ? rule.amount : 0;
  }

  /**
   * TDS (Section 192 - New Regime FY 2025-26)
   */
  calculateTDS(annualIncome: number): number {
    let tax = 0;
    let income = annualIncome;
    
    // Standard deduction ₹75,000 (Budget 2024)
    income = Math.max(0, income - 75000);

    if (income > 1500000) {
      tax += (income - 1500000) * 0.30;
      income = 1500000;
    }
    if (income > 1200000) {
      tax += (income - 1200000) * 0.20;
      income = 1200000;
    }
    if (income > 1000000) {
      tax += (income - 1000000) * 0.15;
      income = 1000000;
    }
    if (income > 700000) {
      tax += (income - 700000) * 0.10;
      income = 700000;
    }
    if (income > 300000) {
      tax += (income - 300000) * 0.05;
    }
    
    // Rebate 87A: taxable income ≤ ₹7L
    if (annualIncome - 75000 <= 700000 && tax <= 25000) {
      return 0; 
    }

    // Marginal relief for income just above ₹7L
    if (annualIncome - 75000 > 700000 && annualIncome - 75000 <= 750000) {
      const excess = annualIncome - 75000 - 700000;
      if (tax > excess) tax = excess;
    }

    // Health and Education Cess: 4%
    const cess = tax * 0.04;
    const totalTax = tax + cess;

    return totalTax / 12;
  }

  /**
   * Overtime rate per Indian law — reads multiplier from config
   */
  calculateOvertimePay(dailyRate: number, overtimeMinutes: number, orgRates?: ComplianceRateConfig): number {
    const rates = orgRates || DEFAULT_RATES;
    const hourlyRate = dailyRate / 8;
    const overtimeHours = overtimeMinutes / 60;
    return overtimeHours * (hourlyRate * rates.overtimeMultiplier);
  }

  /**
   * Minimum Wage validation with skill-level support
   */
  validateMinimumWage(
    dailyRate: number,
    state?: string,
    skillLevel?: string,
    orgRates?: ComplianceRateConfig
  ): { isCompliant: boolean; minimumRequired: number; gap: number } {
    const rates = orgRates || DEFAULT_RATES;
    
    let minimumRequired = rates.minimumWageUnskilled;
    switch (skillLevel?.toLowerCase()) {
      case 'semi-skilled': minimumRequired = rates.minimumWageSemiSkilled; break;
      case 'skilled': minimumRequired = rates.minimumWageSkilled; break;
      case 'highly-skilled': minimumRequired = rates.minimumWageHighlySkilled; break;
    }

    return {
      isCompliant: dailyRate >= minimumRequired,
      minimumRequired,
      gap: Math.max(0, minimumRequired - dailyRate),
    };
  }

  /**
   * Full compliance summary for an org
   */
  async getComplianceSummary(organizationId: string) {
    const rates = await this.getRates(organizationId);
    const employees = await this.prisma.employee.findMany({
      where: { organizationId, status: 'ACTIVE' },
      include: { trade: true },
    });

    const wageViolations = employees.filter((emp) => {
      const check = this.validateMinimumWage(emp.dailyRate, undefined, emp.trade?.name, rates);
      return !check.isCompliant;
    });

    const esiEligible = employees.filter((emp) => emp.dailyRate * 26 <= rates.esiGrossCeiling);
    const epfEligible = employees.filter((emp) => emp.dailyRate * 26 <= rates.epfWageCeiling * 2); // rough

    return {
      totalEmployees: employees.length,
      wageViolations: wageViolations.length,
      wageViolationDetails: wageViolations.map((e) => ({
        id: e.id, code: e.code, name: `${e.firstName} ${e.lastName}`,
        dailyRate: e.dailyRate, trade: e.trade?.name,
      })),
      esiEligibleCount: esiEligible.length,
      epfEligibleCount: epfEligible.length,
      currentRates: rates,
    };
  }

  /**
   * Update a compliance rule for an org
   */
  async updateRule(organizationId: string, ruleKey: string, ruleValue: string, description?: string) {
    this.invalidateCache(organizationId);
    const existing = await this.prisma.complianceRule.findFirst({
      where: { organizationId, code: ruleKey },
    });
    if (existing) {
      return this.prisma.complianceRule.update({
        where: { id: existing.id },
        data: {
          parameters: JSON.stringify({ value: parseFloat(ruleValue) || ruleValue, description }),
          name: description || existing.name,
        },
      });
    }
    return this.prisma.complianceRule.create({
      data: {
        organizationId,
        name: description || ruleKey,
        code: ruleKey,
        ruleType: 'CUSTOM',
        effectiveFrom: new Date(),
        parameters: JSON.stringify({ value: parseFloat(ruleValue) || ruleValue, description }),
        isActive: true,
      },
    });
  }

  /**
   * List all compliance rules for an org
   */
  async getRules(organizationId: string) {
    const customRules = await this.prisma.complianceRule.findMany({
      where: { organizationId },
    });
    return {
      defaults: DEFAULT_RATES,
      customRules,
      effectiveRates: await this.getRates(organizationId),
    };
  }
}
