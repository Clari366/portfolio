import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface CreateAssetDto {
  name: string;
  assetCode: string;
  category: string;
  status?: string;
  purchaseDate?: string | Date;
  purchaseCost?: number;
}

export interface UpdateAssetDto {
  name?: string;
  assetCode?: string;
  category?: string;
  status?: string;
  purchaseDate?: string | Date;
  purchaseCost?: number;
}

export interface AssignAssetDto {
  employeeId: string;
  assignedBy?: string;
}

export interface AssetFilterDto {
  category?: string;
  status?: string;
  search?: string;
}

@Injectable()
export class AssetsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(organizationId: string, filters?: AssetFilterDto) {
    const where: any = {
      organizationId,
      deletedAt: null,
    };

    if (filters?.category) {
      where.category = filters.category;
    }

    if (filters?.status) {
      where.status = filters.status;
    }

    if (filters?.search) {
      where.OR = [
        { name: { contains: filters.search } },
        { assetCode: { contains: filters.search } },
      ];
    }

    return this.prisma.asset.findMany({
      where,
      include: {
        assignments: {
          where: { returnDate: null },
          include: {
            employee: {
              select: {
                id: true,
                code: true,
                firstName: true,
                lastName: true,
                phone: true,
              },
            },
          },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(organizationId: string, data: CreateAssetDto) {
    if (!data.name || !data.assetCode || !data.category) {
      throw new BadRequestException('name, assetCode, and category are required');
    }

    const existing = await this.prisma.asset.findFirst({
      where: {
        organizationId,
        assetCode: data.assetCode.trim(),
        deletedAt: null,
      },
    });

    if (existing) {
      throw new BadRequestException(
        `Asset with code "${data.assetCode}" already exists in this organization`,
      );
    }

    return this.prisma.asset.create({
      data: {
        organizationId,
        name: data.name.trim(),
        assetCode: data.assetCode.trim(),
        category: data.category,
        status: data.status || 'AVAILABLE',
        purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : null,
        purchaseCost: data.purchaseCost != null ? Number(data.purchaseCost) : null,
      },
    });
  }

  async findOne(organizationId: string, id: string) {
    const asset = await this.prisma.asset.findFirst({
      where: {
        id,
        organizationId,
        deletedAt: null,
      },
      include: {
        assignments: {
          include: {
            employee: {
              select: {
                id: true,
                code: true,
                firstName: true,
                lastName: true,
                phone: true,
                status: true,
              },
            },
          },
          orderBy: { assignedDate: 'desc' },
        },
      },
    });

    if (!asset) {
      throw new NotFoundException(`Asset with ID "${id}" not found`);
    }

    return asset;
  }

  async update(organizationId: string, id: string, data: UpdateAssetDto) {
    const asset = await this.prisma.asset.findFirst({
      where: {
        id,
        organizationId,
        deletedAt: null,
      },
    });

    if (!asset) {
      throw new NotFoundException(`Asset with ID "${id}" not found`);
    }

    if (data.assetCode && data.assetCode.trim() !== asset.assetCode) {
      const duplicate = await this.prisma.asset.findFirst({
        where: {
          organizationId,
          assetCode: data.assetCode.trim(),
          deletedAt: null,
          NOT: { id },
        },
      });

      if (duplicate) {
        throw new BadRequestException(
          `Asset code "${data.assetCode}" is already in use by another asset`,
        );
      }
    }

    return this.prisma.asset.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name.trim() }),
        ...(data.assetCode !== undefined && { assetCode: data.assetCode.trim() }),
        ...(data.category !== undefined && { category: data.category }),
        ...(data.status !== undefined && { status: data.status }),
        ...(data.purchaseDate !== undefined && {
          purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : null,
        }),
        ...(data.purchaseCost !== undefined && {
          purchaseCost: data.purchaseCost != null ? Number(data.purchaseCost) : null,
        }),
      },
    });
  }

  async assign(organizationId: string, id: string, data: AssignAssetDto) {
    if (!data.employeeId) {
      throw new BadRequestException('employeeId is required for asset assignment');
    }

    const asset = await this.prisma.asset.findFirst({
      where: {
        id,
        organizationId,
        deletedAt: null,
      },
    });

    if (!asset) {
      throw new NotFoundException(`Asset with ID "${id}" not found`);
    }

    if (asset.status === 'ASSIGNED') {
      throw new BadRequestException(
        `Asset "${asset.name}" (${asset.assetCode}) is already assigned`,
      );
    }

    if (asset.status === 'MAINTENANCE' || asset.status === 'RETIRED') {
      throw new BadRequestException(
        `Asset "${asset.name}" (${asset.assetCode}) is currently in ${asset.status} status and cannot be assigned`,
      );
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

    return this.prisma.$transaction(async (tx) => {
      const assignment = await tx.assetAssignment.create({
        data: {
          assetId: id,
          employeeId: data.employeeId,
          assignedDate: new Date(),
          assignedBy: data.assignedBy || null,
        },
        include: {
          asset: true,
          employee: {
            select: {
              id: true,
              code: true,
              firstName: true,
              lastName: true,
              phone: true,
            },
          },
        },
      });

      await tx.asset.update({
        where: { id },
        data: { status: 'ASSIGNED' },
      });

      return assignment;
    });
  }

  async returnAsset(organizationId: string, id: string, returnCondition?: string) {
    const asset = await this.prisma.asset.findFirst({
      where: {
        id,
        organizationId,
        deletedAt: null,
      },
    });

    if (!asset) {
      throw new NotFoundException(`Asset with ID "${id}" not found`);
    }

    const activeAssignment = await this.prisma.assetAssignment.findFirst({
      where: {
        assetId: id,
        returnDate: null,
      },
      orderBy: { assignedDate: 'desc' },
    });

    if (!activeAssignment) {
      throw new BadRequestException(
        `No active assignment found for asset "${asset.name}" (${asset.assetCode})`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedAssignment = await tx.assetAssignment.update({
        where: { id: activeAssignment.id },
        data: {
          returnDate: new Date(),
          returnCondition: returnCondition || 'GOOD',
        },
        include: {
          asset: true,
          employee: {
            select: {
              id: true,
              code: true,
              firstName: true,
              lastName: true,
              phone: true,
            },
          },
        },
      });

      await tx.asset.update({
        where: { id },
        data: { status: 'AVAILABLE' },
      });

      return updatedAssignment;
    });
  }

  async findByEmployee(organizationId: string, employeeId: string) {
    const employee = await this.prisma.employee.findFirst({
      where: {
        id: employeeId,
        organizationId,
      },
    });

    if (!employee) {
      throw new NotFoundException(`Employee with ID "${employeeId}" not found`);
    }

    return this.prisma.assetAssignment.findMany({
      where: {
        employeeId,
        asset: {
          organizationId,
          deletedAt: null,
        },
      },
      include: {
        asset: true,
      },
      orderBy: { assignedDate: 'desc' },
    });
  }
}
