import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { ComplianceService } from '../compliance/compliance.service.js';

@Injectable()
export class PayrollService {
  constructor(
    private prisma: PrismaService,
    private complianceService: ComplianceService
  ) {}

  // Valid payroll state transitions
  private readonly PAYROLL_TRANSITIONS: Record<string, string[]> = {
    'DRAFT': ['CALCULATING'],
    'CALCULATING': ['CALCULATED', 'DRAFT'], // can revert on error
    'CALCULATED': ['REVIEW'],
    'REVIEW': ['APPROVED', 'CALCULATED'], // can send back for recalc
    'APPROVED': ['PROCESSED'],
    'PROCESSED': ['LOCKED'],
    'LOCKED': [], // terminal state
  };

  async generatePayrollRun(organizationId: string, periodStart: string, periodEnd: string, userId: string) {
    const start = new Date(periodStart);
    const end = new Date(periodEnd);

    // Create Draft Payroll Run
    const run = await this.prisma.payrollRun.create({
      data: {
        organizationId,
        periodStart: start,
        periodEnd: end,
        status: 'DRAFT',
        processedBy: userId
      }
    });

    // Transition to CALCULATING
    await this.prisma.payrollRun.update({
      where: { id: run.id },
      data: { status: 'CALCULATING' }
    });

    try {
      // Get all employees
      const employees = await this.prisma.employee.findMany({
        where: { organizationId, status: 'ACTIVE' }
      });

      for (const emp of employees) {
        // Calculate actual days worked (8h full-day = 1.0, 4h half-day = 0.5, approved paid leave = 1.0)
        const attendances = await this.prisma.dailyAttendance.findMany({
          where: {
            organizationId,
            employeeId: emp.id,
            date: { gte: start, lte: end },
          }
        });

        let actualDaysWorked = 0;
        for (const att of attendances) {
          if (att.status === 'PRESENT' || att.status === 'OVERTIME' || att.status === 'LATE') {
            actualDaysWorked += 1;
          } else if (att.status === 'HALF_DAY') {
            actualDaysWorked += 0.5;
          } else if (att.status === 'ON_LEAVE') {
            actualDaysWorked += 1; // Count approved leave as paid
          }
        }

        const basePay = emp.dailyRate * actualDaysWorked;

        let overtimePay = 0;
        let leaveDeductions = 0;
        let advancesDeduction = 0;

        // 1. Calculate Overtime from AttendanceExceptions
        const overtimes = await this.prisma.attendanceException.findMany({
          where: {
            organizationId,
            dailyAttendance: { employeeId: emp.id, date: { gte: start, lte: end } },
            type: 'OVERTIME',
            status: { in: ['APPROVED', 'PENDING', 'RESOLVED'] }
          }
        });
        const totalOvertimeMinutes = overtimes.reduce((acc, ot) => acc + ot.minutes, 0);
        overtimePay = this.complianceService.calculateOvertimePay(emp.dailyRate, totalOvertimeMinutes);

        // 2. Unpaid Leave Deductions (if not already excluded from actualDaysWorked)
        // Since daily-rate basePay only pays for worked/paid days, leaveDeductions is 0 to avoid double-deduction.
        leaveDeductions = 0;

        // 3. Advances
        const pendingAdvances = await this.prisma.advance.findMany({
          where: { organizationId, employeeId: emp.id, status: 'APPROVED' }
        });
        advancesDeduction = pendingAdvances.reduce((acc, adv) => acc + adv.amount, 0);

        // 4. Compliance & Statutory Deductions
        const grossPay = basePay + overtimePay;

        const epf = this.complianceService.calculateEPF(basePay);
        const esi = this.complianceService.calculateESI(grossPay);
        const professionalTax = this.complianceService.calculateProfessionalTax(grossPay, 'karnataka');
        
        const annualIncome = grossPay * 12;
        const tds = this.complianceService.calculateTDS(annualIncome);

        const netPay = grossPay - epf.employee - esi.employee - professionalTax - tds - leaveDeductions - advancesDeduction;

        const payslipData = {
          organizationId,
          payrollRunId: run.id,
          employeeId: emp.id,
          basePay,
          overtimePay,
          leaveDeductions,
          advances: advancesDeduction,
          otherDeductions: 0,
          netPay,
          status: 'GENERATED'
        };

        try {
          await (this.prisma.payslip as any).create({
            data: {
              ...payslipData,
              epfEmployee: epf.employee,
              epfEmployer: epf.employer,
              esiEmployee: esi.employee,
              esiEmployer: esi.employer,
              professionalTax,
              tds,
              grossPay
            }
          });
        } catch (err) {
          await this.prisma.payslip.create({
            data: payslipData
          });
        }

        // Mark advances as REPAID
        for (const adv of pendingAdvances) {
          await this.prisma.advance.update({
            where: { id: adv.id },
            data: { status: 'REPAID' }
          });
        }
      }

      // Transition to CALCULATED
      await this.prisma.payrollRun.update({
        where: { id: run.id },
        data: { status: 'CALCULATED' }
      });
    } catch (error) {
      // Revert to DRAFT on error
      await this.prisma.payrollRun.update({
        where: { id: run.id },
        data: { status: 'DRAFT' }
      });
      throw error;
    }

    return this.getPayrollRun(organizationId, run.id);
  }

  async transitionPayrollStatus(organizationId: string, runId: string, newStatus: string, userId: string) {
    const run = await this.prisma.payrollRun.findFirst({
      where: { id: runId, organizationId }
    });
    if (!run) throw new NotFoundException('Payroll run not found');

    const allowedTransitions = this.PAYROLL_TRANSITIONS[run.status] || [];
    if (!allowedTransitions.includes(newStatus)) {
      throw new Error(`Cannot transition from ${run.status} to ${newStatus}. Allowed: ${allowedTransitions.join(', ')}`);
    }

    const updateData: any = { status: newStatus };
    if (newStatus === 'PROCESSED') {
      updateData.processedBy = userId;
    }

    return this.prisma.payrollRun.update({
      where: { id: runId },
      data: updateData,
    });
  }

  async getPayrollRuns(organizationId: string) {
    return this.prisma.payrollRun.findMany({
      where: { organizationId },
      orderBy: { periodStart: 'desc' }
    });
  }

  async getPayrollRun(organizationId: string, runId: string) {
    const run = await this.prisma.payrollRun.findFirst({
      where: { id: runId, organizationId },
      include: {
        payslips: {
          include: {
            employee: true
          }
        }
      }
    });
    if (!run) throw new NotFoundException('Payroll run not found');
    return run;
  }

  // Advances Management
  async getAdvances(organizationId: string) {
    return this.prisma.advance.findMany({
      where: { organizationId },
      include: { employee: true },
      orderBy: { dateGiven: 'desc' }
    });
  }

  async createAdvance(organizationId: string, employeeId: string, amount: number, reason: string) {
    return this.prisma.advance.create({
      data: {
        organizationId,
        employeeId,
        amount,
        reason,
        dateGiven: new Date(),
        status: 'PENDING'
      }
    });
  }

  async approveAdvance(organizationId: string, advanceId: string) {
    const adv = await this.prisma.advance.findFirst({
      where: { id: advanceId, organizationId }
    });
    if (!adv) throw new NotFoundException('Advance not found');

    return this.prisma.advance.update({
      where: { id: advanceId },
      data: { status: 'APPROVED' }
    });
  }

  async getBOCWFormT(organizationId: string, runId: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId }
    });

    const run = await this.prisma.payrollRun.findFirst({
      where: { id: runId, organizationId },
      include: {
        payslips: {
          include: {
            employee: {
              include: {
                trade: true,
                contractor: true,
              }
            }
          }
        }
      }
    });

    if (!run) throw new NotFoundException('Payroll run not found');

    const formatDate = (d: Date) => d.toISOString().split('T')[0];
    const periodStartStr = formatDate(run.periodStart);
    const periodEndStr = formatDate(run.periodEnd);

    const slips = run.payslips.map((p, index) => {
      const emp = p.employee;
      const daysWorked = emp.dailyRate > 0 ? Math.round(p.basePay / emp.dailyRate) : 0;
      const epf = (p as any).epfEmployee || Math.round(p.basePay * 0.12);
      const esi = (p as any).esiEmployee || Math.round((p.basePay + p.overtimePay) * 0.0075);
      const pt = (p as any).professionalTax || 200;
      const advances = p.advances || 0;
      const totalDeductions = epf + esi + pt + advances + (p.leaveDeductions || 0);
      const grossWages = p.basePay + p.overtimePay;
      const netPay = grossWages - totalDeductions;

      return {
        serialNumber: index + 1,
        slipId: p.id,
        employeeId: emp.id,
        employeeCode: emp.code,
        workerName: `${emp.firstName} ${emp.lastName}`,
        fatherName: `${emp.firstName}'s Father`, // Statutory placeholder
        trade: emp.trade?.name || 'General Construction',
        contractor: emp.contractor?.name || 'Direct Labor',
        employmentType: emp.employmentType,
        dailyRate: emp.dailyRate,
        daysWorked,
        wagePeriod: `${periodStartStr} to ${periodEndStr}`,
        uanNumber: emp.uanNumber || 'N/A',
        esiNumber: emp.esiNumber || 'N/A',
        panNumber: emp.panNumber || 'N/A',
        bankAccount: emp.bankAccountNumber || 'N/A',
        bankIfsc: emp.bankIfscCode || 'N/A',
        earnings: {
          basePay: p.basePay,
          overtimePay: p.overtimePay,
          grossWages
        },
        deductions: {
          epf,
          esi,
          professionalTax: pt,
          advanceRepayment: advances,
          leaveDeductions: p.leaveDeductions,
          totalDeductions
        },
        netAmountPaid: netPay,
        paymentDate: formatDate(run.createdAt)
      };
    });

    const headerLines = [
      `"FORM T - WAGE SLIP / REGISTER OF WAGES"`,
      `"[See Rule 241(1)(a)(ii) and 241(1)(b) of Building and Other Construction Workers (RECS) Central Rules, 1998]"`,
      `"Establishment Name & Address:","${org?.name || 'Apex Builders & Infrastructure Ltd'}"`,
      `"Wage Period:","${periodStartStr} to ${periodEndStr}"`,
      `"Run Status:","${run.status}"`,
      `""`
    ];

    const tableHeaders = [
      'S.No', 'Employee Code', 'Worker Name', 'Trade', 'Contractor', 'Daily Rate (INR)',
      'Days Worked', 'Base Pay (INR)', 'Overtime (INR)', 'Gross Wages (INR)',
      'EPF 12% (INR)', 'ESI 0.75% (INR)', 'Prof Tax (INR)', 'Advances (INR)',
      'Total Deductions (INR)', 'Net Payable (INR)', 'Bank Account', 'IFSC Code', 'Signature / Thumb'
    ];

    const dataRows = slips.map(s => [
      s.serialNumber,
      `"${s.employeeCode}"`,
      `"${s.workerName}"`,
      `"${s.trade}"`,
      `"${s.contractor}"`,
      s.dailyRate,
      s.daysWorked,
      s.earnings.basePay,
      s.earnings.overtimePay,
      s.earnings.grossWages,
      s.deductions.epf,
      s.deductions.esi,
      s.deductions.professionalTax,
      s.deductions.advanceRepayment,
      s.deductions.totalDeductions,
      s.netAmountPaid,
      `"${s.bankAccount}"`,
      `"${s.bankIfsc}"`,
      `""`
    ]);

    const csvContent = [
      ...headerLines,
      tableHeaders.join(','),
      ...dataRows.map(r => r.join(','))
    ].join('\n');

    return {
      establishment: org?.name || 'Apex Builders & Infrastructure Ltd',
      periodStart: periodStartStr,
      periodEnd: periodEndStr,
      runStatus: run.status,
      workerCount: slips.length,
      totalGrossWages: slips.reduce((acc, s) => acc + s.earnings.grossWages, 0),
      totalNetWages: slips.reduce((acc, s) => acc + s.netAmountPaid, 0),
      slips,
      csvData: csvContent
    };
  }
}
