import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class PlanningService {
  constructor(private prisma: PrismaService) {}

  async getRequirements(organizationId: string, projectId?: string) {
    const where: any = { organizationId };
    if (projectId) where.projectId = projectId;
    
    return this.prisma.workforceRequirement.findMany({
      where,
      include: {
        project: true,
        trade: true
      },
      orderBy: { startDate: 'asc' }
    });
  }

  async createRequirement(organizationId: string, data: any) {
    return this.prisma.workforceRequirement.create({
      data: {
        organizationId,
        projectId: data.projectId,
        tradeId: data.tradeId,
        requiredCount: typeof data.requiredCount === 'string' ? parseInt(data.requiredCount) : (data.requiredCount || 1),
        startDate: new Date(data.startDate),
        endDate: new Date(data.endDate)
      }
    });
  }

  /**
   * Generates a workforce forecast/utilization report.
   * Compares requiredCount vs actual allocated employees by Trade and Project.
   */
  async getForecast(organizationId: string) {
    // 1. Get all requirements
    const requirements = await this.prisma.workforceRequirement.findMany({
      where: { organizationId },
      include: { trade: true, project: true }
    });

    // 2. Get current active allocations
    const activeAllocations = await this.prisma.projectEmployee.findMany({
      where: {
        project: { organizationId }
      },
      include: {
        employee: {
          include: { trade: true }
        }
      }
    });

    // 3. Group allocations by Project & Trade
    const allocationMap = new Map<string, number>();
    for (const alloc of activeAllocations) {
      if (!alloc.employee.trade) continue;
      const key = `${alloc.projectId}-${alloc.employee.trade.id}`;
      allocationMap.set(key, (allocationMap.get(key) || 0) + 1);
    }

    // 4. Build Forecast Output
    return requirements.map(req => {
      const key = `${req.projectId}-${req.tradeId}`;
      const allocatedCount = allocationMap.get(key) || 0;
      const variance = allocatedCount - req.requiredCount;
      
      return {
        id: req.id,
        projectId: req.projectId,
        projectName: req.project.name,
        tradeId: req.tradeId,
        tradeName: req.trade.name,
        startDate: req.startDate,
        endDate: req.endDate,
        requiredCount: req.requiredCount,
        allocatedCount,
        variance,
        status: variance === 0 ? 'OPTIMAL' : variance < 0 ? 'SHORTAGE' : 'SURPLUS'
      };
    });
  }
}
