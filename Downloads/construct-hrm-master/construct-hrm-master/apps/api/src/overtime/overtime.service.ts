import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class OvertimeService {
  constructor(private readonly prisma: PrismaService) {}

  async create(organizationId: string, data: any, user: any) {
    const employee = await this.prisma.employee.findFirst({
      where: { id: data.employeeId, organizationId },
    });

    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    const hours = parseFloat(data.hoursRequested || data.hours || 0);
    const multiplier = parseFloat(data.calculatedRateMultiplier || 2.0); // Code on Wages 2019 min 2x
    const dailyRate = employee.dailyRate || 600;
    const hourlyRate = dailyRate / 8;
    const totalPay = Math.round(hourlyRate * hours * multiplier);

    return this.prisma.overtimeRecord.create({
      data: {
        organizationId,
        employeeId: employee.id,
        projectId: data.projectId || null,
        siteId: data.siteId || null,
        date: data.date ? new Date(data.date) : new Date(),
        hoursRequested: hours,
        hoursApproved: data.hoursApproved ? parseFloat(data.hoursApproved) : null,
        calculatedRateMultiplier: multiplier,
        hourlyWageRate: hourlyRate,
        totalOvertimePay: totalPay,
        status: data.status || 'PENDING_SUPERVISOR',
        reason: data.reason || 'Continuous site activity / concrete pour',
        supervisorNote: data.supervisorNote || null,
        supervisorId: user?.id || null,
      },
      include: {
        employee: true,
        project: true,
        site: true,
      },
    });
  }

  async findAll(organizationId: string, query: any = {}, user?: any, userRole?: string) {
    const { projectId, siteId, employeeId, status, startDate, endDate } = query;

    let whereClause: any = { organizationId };

    if (userRole === 'EMPLOYEE' && user?.id) {
      const emp = await this.prisma.employee.findFirst({
        where: { userId: user.id, organizationId },
      });
      if (emp) {
        whereClause.employeeId = emp.id;
      }
    } else if (employeeId) {
      whereClause.employeeId = employeeId;
    }

    if (projectId) whereClause.projectId = projectId;
    if (siteId) whereClause.siteId = siteId;
    if (status) whereClause.status = status;

    if (startDate || endDate) {
      whereClause.date = {};
      if (startDate) whereClause.date.gte = new Date(startDate);
      if (endDate) whereClause.date.lte = new Date(endDate);
    }

    return this.prisma.overtimeRecord.findMany({
      where: whereClause,
      include: {
        employee: true,
        project: true,
        site: true,
      },
      orderBy: { date: 'desc' },
    });
  }

  async findOne(organizationId: string, id: string) {
    const record = await this.prisma.overtimeRecord.findFirst({
      where: { id, organizationId },
      include: {
        employee: true,
        project: true,
        site: true,
      },
    });

    if (!record) {
      throw new NotFoundException('Overtime record not found');
    }
    return record;
  }

  async approve(organizationId: string, id: string, approveData: any, user: any, userRole?: string) {
    const existing = await this.findOne(organizationId, id);

    const approvedHours = approveData.hoursApproved
      ? parseFloat(approveData.hoursApproved)
      : existing.hoursRequested;

    const hourlyRate = existing.hourlyWageRate || 75;
    const multiplier = existing.calculatedRateMultiplier || 2.0;
    const finalTotalPay = Math.round(hourlyRate * approvedHours * multiplier);

    // If supervisor approves, moves to PENDING_HR (or APPROVED if org owner/hr admin directly signs off)
    let nextStatus = 'APPROVED';
    if (userRole === 'SUPERVISOR') {
      nextStatus = 'PENDING_HR';
    }

    return this.prisma.overtimeRecord.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        hoursApproved: approvedHours,
        totalOvertimePay: finalTotalPay,
        supervisorNote: approveData.supervisorNote || existing.supervisorNote,
        hrNote: approveData.hrNote || existing.hrNote,
        approvedById: user?.id,
        approvedAt: new Date(),
      },
      include: {
        employee: true,
        project: true,
        site: true,
      },
    });
  }

  async reject(organizationId: string, id: string, rejectData: any, user: any) {
    const existing = await this.findOne(organizationId, id);

    return this.prisma.overtimeRecord.update({
      where: { id: existing.id },
      data: {
        status: 'REJECTED',
        hrNote: rejectData.reason || rejectData.hrNote || 'Rejected by management',
        approvedById: user?.id,
        approvedAt: new Date(),
      },
      include: {
        employee: true,
        project: true,
        site: true,
      },
    });
  }
}
