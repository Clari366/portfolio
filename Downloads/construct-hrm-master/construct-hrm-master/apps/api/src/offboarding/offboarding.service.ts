import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface InitiateExitDto {
  employeeId: string;
  exitType: string;
  reason?: string;
  lastWorkingDate?: string | Date;
  initiatedBy?: string;
}

export interface SettlementOverridesDto {
  bonusAmount?: number;
  deductions?: number;
  leaveEncashment?: number;
  gratuity?: number;
  daysWorked?: number;
}

const EXIT_STATUS_FLOW = [
  'INITIATED',
  'HR_REVIEW',
  'CLEARANCE',
  'SETTLED',
  'CLOSED',
] as const;

@Injectable()
export class OffboardingService {
  constructor(private readonly prisma: PrismaService) {}

  async initiateExit(organizationId: string, data: InitiateExitDto) {
    if (!data.employeeId || !data.exitType) {
      throw new BadRequestException('employeeId and exitType are required');
    }

    const employee = await this.prisma.employee.findFirst({
      where: {
        id: data.employeeId,
        organizationId,
      },
    });

    if (!employee) {
      throw new NotFoundException(`Employee with ID "${data.employeeId}" not found`);
    }

    const existingRequest = await this.prisma.exitRequest.findUnique({
      where: { employeeId: data.employeeId },
    });

    if (existingRequest) {
      throw new BadRequestException(
        `An exit request already exists for this employee with status "${existingRequest.status}"`,
      );
    }

    return this.prisma.exitRequest.create({
      data: {
        organizationId,
        employeeId: data.employeeId,
        exitType: data.exitType,
        requestDate: new Date(),
        lastWorkingDate: data.lastWorkingDate ? new Date(data.lastWorkingDate) : null,
        reason: data.reason || null,
        status: 'INITIATED',
        initiatedBy: data.initiatedBy || null,
      },
      include: {
        employee: {
          select: {
            id: true,
            code: true,
            firstName: true,
            lastName: true,
            phone: true,
            dateOfJoining: true,
            status: true,
          },
        },
        finalSettlement: true,
      },
    });
  }

  async getExitRequests(organizationId: string, status?: string) {
    const where: any = { organizationId };

    if (status) {
      where.status = status;
    }

    return this.prisma.exitRequest.findMany({
      where,
      include: {
        employee: {
          select: {
            id: true,
            code: true,
            firstName: true,
            lastName: true,
            phone: true,
            dateOfJoining: true,
            status: true,
            department: { select: { id: true, name: true } },
            trade: { select: { id: true, name: true } },
          },
        },
        finalSettlement: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getExitRequest(organizationId: string, id: string) {
    const exitRequest = await this.prisma.exitRequest.findFirst({
      where: {
        id,
        organizationId,
      },
      include: {
        employee: {
          include: {
            department: true,
            trade: true,
            branch: true,
          },
        },
        finalSettlement: true,
      },
    });

    if (!exitRequest) {
      throw new NotFoundException(`Exit request with ID "${id}" not found`);
    }

    return exitRequest;
  }

  async advanceStatus(organizationId: string, id: string, targetStatus?: string) {
    const exitRequest = await this.prisma.exitRequest.findFirst({
      where: {
        id,
        organizationId,
      },
    });

    if (!exitRequest) {
      throw new NotFoundException(`Exit request with ID "${id}" not found`);
    }

    let nextStatus: string;

    if (targetStatus) {
      if (!EXIT_STATUS_FLOW.includes(targetStatus as any)) {
        throw new BadRequestException(
          `Invalid status "${targetStatus}". Valid statuses are: ${EXIT_STATUS_FLOW.join(', ')}`,
        );
      }
      nextStatus = targetStatus;
    } else {
      const currentIndex = EXIT_STATUS_FLOW.indexOf(exitRequest.status as any);
      if (currentIndex === -1 || currentIndex >= EXIT_STATUS_FLOW.length - 1) {
        throw new BadRequestException(
          `Exit request is already in "${exitRequest.status}" status and cannot be advanced further`,
        );
      }
      nextStatus = EXIT_STATUS_FLOW[currentIndex + 1];
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.exitRequest.update({
        where: { id },
        data: { status: nextStatus },
        include: {
          employee: true,
          finalSettlement: true,
        },
      });

      if (nextStatus === 'CLOSED') {
        await tx.employee.update({
          where: { id: exitRequest.employeeId },
          data: { status: 'TERMINATED' },
        });
      }

      return updated;
    });
  }

  async calculateSettlement(
    organizationId: string,
    exitRequestId: string,
    overrides?: SettlementOverridesDto,
    processedBy?: string,
  ) {
    const exitRequest = await this.prisma.exitRequest.findFirst({
      where: {
        id: exitRequestId,
        organizationId,
      },
      include: {
        employee: true,
      },
    });

    if (!exitRequest) {
      throw new NotFoundException(`Exit request with ID "${exitRequestId}" not found`);
    }

    const employee = exitRequest.employee;
    const dailyRate = employee.dailyRate || 0;

    // 1. Days Worked from Employee.dateOfJoining
    let daysWorked: number;
    if (overrides?.daysWorked != null) {
      daysWorked = Number(overrides.daysWorked);
    } else {
      const startDate = employee.dateOfJoining
        ? new Date(employee.dateOfJoining)
        : new Date(employee.createdAt);
      const endDate = exitRequest.lastWorkingDate
        ? new Date(exitRequest.lastWorkingDate)
        : new Date();
      const diffMs = Math.max(0, endDate.getTime() - startDate.getTime());
      daysWorked = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    }

    // 2. Basic Leave Encashment (unused leave × dailyRate)
    let leaveEncashment: number;
    if (overrides?.leaveEncashment != null) {
      leaveEncashment = Number(overrides.leaveEncashment);
    } else {
      const balances = await this.prisma.leaveBalance.findMany({
        where: {
          employeeId: employee.id,
          organizationId,
        },
        include: { leaveType: true },
      });

      let unusedLeaveDays = 0;
      if (balances.length > 0) {
        unusedLeaveDays = balances.reduce((acc, bal) => {
          const remaining = (bal.allocated + bal.carriedForward) - (bal.used + bal.pending);
          return acc + Math.max(0, remaining);
        }, 0);
      } else {
        const paidTypes = await this.prisma.leaveType.findMany({
          where: { organizationId, isPaid: true },
        });
        const totalAllocated = paidTypes.reduce((acc, t) => acc + t.annualAllocation, 0);
        const approvedLeaves = await this.prisma.leaveRequest.findMany({
          where: {
            employeeId: employee.id,
            organizationId,
            status: 'HR_APPROVED',
            leaveType: { isPaid: true },
          },
        });
        const usedDays = approvedLeaves.reduce((acc, req) => {
          const days =
            Math.ceil(
              (new Date(req.endDate).getTime() - new Date(req.startDate).getTime()) /
                (1000 * 60 * 60 * 24),
            ) + 1;
          return acc + Math.max(1, days);
        }, 0);
        unusedLeaveDays = Math.max(0, totalAllocated - usedDays);
      }

      leaveEncashment = Number((unusedLeaveDays * dailyRate).toFixed(2));
    }

    // 3. Gratuity (if > 5 years: 15 days salary × years of service / 26)
    let gratuity: number;
    if (overrides?.gratuity != null) {
      gratuity = Number(overrides.gratuity);
    } else {
      const yearsOfService = daysWorked / 365.25;
      if (yearsOfService >= 5) {
        const fifteenDaysSalary = 15 * dailyRate;
        gratuity = Number(((fifteenDaysSalary * yearsOfService) / 26).toFixed(2));
      } else {
        gratuity = 0;
      }
    }

    // 4. Deductions from pending advances
    let deductions: number;
    if (overrides?.deductions != null) {
      deductions = Number(overrides.deductions);
    } else {
      const pendingAdvances = await this.prisma.advance.findMany({
        where: {
          employeeId: employee.id,
          organizationId,
          status: { in: ['PENDING', 'APPROVED'] },
        },
      });
      deductions = Number(
        pendingAdvances.reduce((sum, adv) => sum + adv.amount, 0).toFixed(2),
      );
    }

    // 5. Bonus Amount
    const bonusAmount =
      overrides?.bonusAmount != null ? Number(overrides.bonusAmount) : 0;

    // 6. Net Settlement
    const netSettlement = Number(
      ((leaveEncashment + gratuity + bonusAmount) - deductions).toFixed(2),
    );

    return this.prisma.finalSettlement.upsert({
      where: { exitRequestId },
      create: {
        exitRequestId,
        daysWorked,
        leaveEncashment,
        gratuity,
        bonusAmount,
        deductions,
        netSettlement,
        status: 'DRAFT',
        processedBy: processedBy || null,
      },
      update: {
        daysWorked,
        leaveEncashment,
        gratuity,
        bonusAmount,
        deductions,
        netSettlement,
        status: 'DRAFT',
        processedBy: processedBy || null,
      },
    });
  }

  async approveSettlement(
    organizationId: string,
    settlementId: string,
    processedBy?: string,
  ) {
    const settlement = await this.prisma.finalSettlement.findFirst({
      where: {
        OR: [{ id: settlementId }, { exitRequestId: settlementId }],
        exitRequest: { organizationId },
      },
      include: {
        exitRequest: true,
      },
    });

    if (!settlement) {
      throw new NotFoundException(`Final settlement not found`);
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedSettlement = await tx.finalSettlement.update({
        where: { id: settlement.id },
        data: {
          status: 'APPROVED',
          processedAt: new Date(),
          processedBy: processedBy || null,
        },
        include: {
          exitRequest: true,
        },
      });

      if (settlement.exitRequest.status !== 'CLOSED') {
        await tx.exitRequest.update({
          where: { id: settlement.exitRequestId },
          data: { status: 'SETTLED' },
        });
      }

      await tx.advance.updateMany({
        where: {
          organizationId,
          employeeId: settlement.exitRequest.employeeId,
          status: { in: ['PENDING', 'APPROVED'] },
        },
        data: {
          status: 'REPAID',
        },
      });

      return updatedSettlement;
    });
  }
}
