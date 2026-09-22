import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class ProjectsService {
  constructor(private prisma: PrismaService) {}

  async findAll(organizationId: string, user?: any, userRole?: string) {
    let where: any = { organizationId };
    if (userRole === 'PROJECT_MANAGER' && user?.id) {
      where.managerId = user.id;
    } else if (userRole === 'SITE_MANAGER' && user?.id) {
      where.sites = { some: { managerId: user.id } };
    }

    return this.prisma.project.findMany({
      where,
      include: {
        sites: {
          include: { zones: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  async findOne(organizationId: string, projectId: string) {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, organizationId },
      include: {
        sites: {
          include: { zones: true }
        },
        contractors: {
          include: { contractor: true }
        },
        employees: {
          include: { employee: true }
        }
      }
    });

    if (!project) {
      throw new NotFoundException(`Project not found`);
    }

    return project;
  }

  async create(organizationId: string, data: any) {
    return this.prisma.project.create({
      data: {
        code: data.code,
        name: data.name,
        status: data.status || 'ACTIVE',
        organizationId,
        ...(data.startDate ? { startDate: new Date(data.startDate) } : {}),
        ...(data.endDate ? { endDate: new Date(data.endDate) } : {}),
      }
    });
  }

  async update(organizationId: string, projectId: string, data: any) {
    await this.findOne(organizationId, projectId);
    return this.prisma.project.update({
      where: { id: projectId },
      data: {
        ...(data.name ? { name: data.name } : {}),
        ...(data.code ? { code: data.code } : {}),
        ...(data.status ? { status: data.status } : {}),
        ...(data.startDate ? { startDate: new Date(data.startDate) } : {}),
        ...(data.endDate ? { endDate: new Date(data.endDate) } : {}),
      }
    });
  }

  async remove(organizationId: string, projectId: string) {
    await this.findOne(organizationId, projectId);
    return this.prisma.project.delete({
      where: { id: projectId }
    });
  }

  async createSite(organizationId: string, projectId: string, data: any) {
    const project = await this.findOne(organizationId, projectId);
    return this.prisma.site.create({
      data: {
        projectId: project.id,
        name: data.name,
        latitude: typeof data.latitude === 'string' ? parseFloat(data.latitude) : data.latitude,
        longitude: typeof data.longitude === 'string' ? parseFloat(data.longitude) : data.longitude,
        radiusMeters: typeof data.radiusMeters === 'string' ? parseInt(data.radiusMeters) : (data.radiusMeters || 200),
      }
    });
  }

  async createZone(organizationId: string, projectId: string, siteId: string, data: any) {
    await this.findOne(organizationId, projectId);
    const site = await this.prisma.site.findFirst({ where: { id: siteId, projectId } });
    if (!site) throw new NotFoundException('Site not found under this project');

    return this.prisma.zone.create({
      data: {
        siteId: site.id,
        name: data.name,
        description: data.description,
      },
    });
  }

  async createWorkAssignment(organizationId: string, zoneId: string, data: any) {
    const zone = await this.prisma.zone.findFirst({
      where: { id: zoneId, site: { project: { organizationId } } },
      include: { site: true },
    });
    if (!zone) throw new NotFoundException('Zone not found');

    return this.prisma.workAssignment.create({
      data: {
        organizationId,
        employeeId: data.employeeId,
        projectId: zone.site.projectId,
        siteId: zone.siteId,
        zoneId: zone.id,
        tradeId: data.tradeId || null,
        shiftTemplateId: data.shiftTemplateId || null,
        supervisorId: data.supervisorId || null,
        title: data.title,
        description: data.description,
        status: data.status || 'PENDING',
        effectiveFrom: data.effectiveFrom ? new Date(data.effectiveFrom) : new Date(),
        effectiveTo: data.effectiveTo ? new Date(data.effectiveTo) : null,
      },
    });
  }

  async assignEmployee(organizationId: string, projectId: string, employeeId: string) {
    await this.findOne(organizationId, projectId);
    const employee = await this.prisma.employee.findFirst({ where: { id: employeeId, organizationId } });
    if (!employee) throw new NotFoundException('Employee not found');

    return this.prisma.projectEmployee.upsert({
      where: {
        projectId_employeeId: { projectId, employeeId },
      },
      update: {},
      create: { projectId, employeeId },
    });
  }

  async assignContractor(organizationId: string, projectId: string, contractorId: string) {
    await this.findOne(organizationId, projectId);
    const contractor = await this.prisma.contractor.findFirst({ where: { id: contractorId, organizationId } });
    if (!contractor) throw new NotFoundException('Contractor not found');

    return this.prisma.projectContractor.upsert({
      where: {
        projectId_contractorId: { projectId, contractorId },
      },
      update: {},
      create: { projectId, contractorId },
    });
  }

  async calculateLabourCost(organizationId: string, projectId: string, periodStart?: string, periodEnd?: string) {
    const project = await this.findOne(organizationId, projectId);

    const start = periodStart ? new Date(periodStart) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const end = periodEnd ? new Date(periodEnd) : new Date();

    // Get site IDs for this project
    const siteIds = project.sites.map(s => s.id);

    // Get time punches at these sites to find active workers
    const punches = await this.prisma.timePunch.findMany({
      where: {
        organizationId,
        siteId: { in: siteIds },
        punchTime: { gte: start, lte: end }
      },
      select: { employeeId: true }
    });

    const activeEmployeeIds = Array.from(new Set(punches.map(p => p.employeeId)));

    // Fetch employee details with trades
    const employees = await this.prisma.employee.findMany({
      where: {
        organizationId,
        OR: [
          { id: { in: activeEmployeeIds } },
          { projectAssignments: { some: { projectId } } }
        ]
      },
      include: {
        trade: true,
        contractor: true,
        dailyAttendances: {
          where: {
            date: { gte: start, lte: end },
            status: { in: ['PRESENT', 'LATE'] }
          }
        }
      }
    });

    let totalDirectCost = 0;
    let totalContractorCost = 0;
    const tradeCostMap: Record<string, { trade: string; workerCount: number; cost: number; daysWorked: number }> = {};

    for (const emp of employees) {
      const daysWorked = emp.dailyAttendances.length;
      const workerCost = daysWorked * (emp.dailyRate || 650);

      if (emp.employmentType === 'DIRECT') {
        totalDirectCost += workerCost;
      } else {
        totalContractorCost += workerCost;
      }

      const tradeName = emp.trade?.name || 'General Construction';
      if (!tradeCostMap[tradeName]) {
        tradeCostMap[tradeName] = { trade: tradeName, workerCount: 0, cost: 0, daysWorked: 0 };
      }
      tradeCostMap[tradeName].workerCount += 1;
      tradeCostMap[tradeName].cost += workerCost;
      tradeCostMap[tradeName].daysWorked += daysWorked;
    }

    return {
      projectId: project.id,
      projectName: project.name,
      projectCode: project.code,
      periodStart: start.toISOString(),
      periodEnd: end.toISOString(),
      totalLabourCost: totalDirectCost + totalContractorCost,
      directLabourCost: totalDirectCost,
      contractorLabourCost: totalContractorCost,
      workerHeadcount: employees.length,
      breakdownByTrade: Object.values(tradeCostMap)
    };
  }
}
