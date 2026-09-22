import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class ShiftsService {
  constructor(private prisma: PrismaService) {}

  async findAllTemplates(organizationId: string) {
    return this.prisma.shiftTemplate.findMany({
      where: { organizationId }
    });
  }

  async createTemplate(organizationId: string, data: any) {
    return this.prisma.shiftTemplate.create({
      data: {
        name: data.name,
        startTime: data.startTime,
        endTime: data.endTime,
        gracePeriod: data.gracePeriod ? parseInt(data.gracePeriod) : 15,
        lunchDuration: data.lunchDuration ? parseInt(data.lunchDuration) : 60,
        organizationId
      }
    });
  }

  async getRosters(organizationId: string, startDate?: string, endDate?: string) {
    const where: any = { organizationId };
    if (startDate && endDate) {
      where.date = {
        gte: new Date(startDate),
        lte: new Date(endDate)
      };
    } else if (startDate) {
      where.date = { gte: new Date(startDate) };
    }
    return this.prisma.roster.findMany({
      where,
      include: {
        employee: true,
        shiftTemplate: true
      },
      orderBy: { date: 'asc' }
    });
  }

  async createRoster(organizationId: string, data: any) {
    const rosterDate = new Date(data.date);
    return this.prisma.roster.upsert({
      where: {
        employeeId_date: {
          employeeId: data.employeeId,
          date: rosterDate,
        },
      },
      update: {
        shiftTemplateId: data.shiftTemplateId,
        status: data.status || 'SCHEDULED',
      },
      create: {
        organizationId,
        shiftTemplateId: data.shiftTemplateId,
        employeeId: data.employeeId,
        date: rosterDate,
        status: data.status || 'SCHEDULED',
      },
      include: {
        employee: true,
        shiftTemplate: true,
      },
    });
  }
}
