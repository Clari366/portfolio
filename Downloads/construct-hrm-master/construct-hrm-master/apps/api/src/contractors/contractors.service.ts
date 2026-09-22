import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class ContractorsService {
  constructor(private prisma: PrismaService) {}

  // Contractor methods
  async findAllContractors(organizationId: string) {
    return this.prisma.contractor.findMany({
      where: { organizationId, deletedAt: null },
      include: {
        _count: {
          select: { workers: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findContractor(organizationId: string, id: string) {
    const contractor = await this.prisma.contractor.findFirst({
      where: { id, organizationId, deletedAt: null },
      include: {
        workers: {
          select: {
            id: true,
            code: true,
            firstName: true,
            lastName: true,
            status: true,
            dailyRate: true,
          },
        },
      },
    });

    if (!contractor) {
      throw new NotFoundException('Contractor not found');
    }

    return contractor;
  }

  async createContractor(organizationId: string, data: any) {
    return this.prisma.contractor.create({
      data: {
        organizationId,
        name: data.name,
        contactName: data.contactName,
        contactPhone: data.contactPhone,
        status: data.status || 'ACTIVE',
      },
    });
  }

  // Trade methods
  async findAllTrades(organizationId: string) {
    return this.prisma.trade.findMany({
      where: { organizationId },
      include: {
        _count: {
          select: { employees: true },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async createTrade(organizationId: string, data: any) {
    return this.prisma.trade.create({
      data: {
        organizationId,
        name: data.name,
        description: data.description,
      },
    });
  }
}
