import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface CreateBranchDto {
  name: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  isHeadquarters?: boolean;
}

export interface UpdateBranchDto {
  name?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  isHeadquarters?: boolean;
}

export interface CreateDepartmentDto {
  branchId?: string | null;
  name: string;
  code: string;
  description?: string | null;
  headUserId?: string | null;
}

export interface UpdateDepartmentDto {
  branchId?: string | null;
  name?: string;
  code?: string;
  description?: string | null;
  headUserId?: string | null;
}

@Injectable()
export class BranchesService {
  constructor(private readonly prisma: PrismaService) {}

  // ==========================================
  // BRANCH METHODS
  // ==========================================

  async findAllBranches(organizationId: string) {
    return this.prisma.branch.findMany({
      where: {
        organizationId,
        deletedAt: null,
      },
      include: {
        departments: {
          where: { deletedAt: null },
          select: {
            id: true,
            name: true,
            code: true,
            headUserId: true,
          },
        },
        _count: {
          select: {
            employees: true,
            departments: true,
          },
        },
      },
      orderBy: [
        { isHeadquarters: 'desc' },
        { name: 'asc' },
      ],
    });
  }

  async findBranch(organizationId: string, id: string) {
    const branch = await this.prisma.branch.findFirst({
      where: {
        id,
        organizationId,
        deletedAt: null,
      },
      include: {
        departments: {
          where: { deletedAt: null },
          include: {
            _count: {
              select: { employees: true },
            },
          },
        },
        _count: {
          select: {
            employees: true,
            departments: true,
          },
        },
      },
    });

    if (!branch) {
      throw new NotFoundException(`Branch with ID ${id} not found`);
    }

    return branch;
  }

  async createBranch(organizationId: string, dto: CreateBranchDto) {
    if (!dto.name || !dto.name.trim()) {
      throw new BadRequestException('Branch name is required');
    }
    if (!dto.address || !dto.address.trim()) {
      throw new BadRequestException('Branch address is required');
    }
    if (!dto.city || !dto.city.trim()) {
      throw new BadRequestException('Branch city is required');
    }
    if (!dto.state || !dto.state.trim()) {
      throw new BadRequestException('Branch state is required');
    }
    if (!dto.pincode || !dto.pincode.trim()) {
      throw new BadRequestException('Branch pincode is required');
    }

    const isHeadquarters = Boolean(dto.isHeadquarters);

    // If setting as headquarters, unset existing HQ for the organization
    if (isHeadquarters) {
      await this.prisma.branch.updateMany({
        where: {
          organizationId,
          isHeadquarters: true,
          deletedAt: null,
        },
        data: { isHeadquarters: false },
      });
    }

    return this.prisma.branch.create({
      data: {
        organizationId,
        name: dto.name.trim(),
        address: dto.address.trim(),
        city: dto.city.trim(),
        state: dto.state.trim(),
        pincode: dto.pincode.trim(),
        isHeadquarters,
      },
      include: {
        departments: {
          where: { deletedAt: null },
        },
        _count: {
          select: {
            employees: true,
            departments: true,
          },
        },
      },
    });
  }

  async updateBranch(organizationId: string, id: string, dto: UpdateBranchDto) {
    const existing = await this.prisma.branch.findFirst({
      where: { id, organizationId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException(`Branch with ID ${id} not found`);
    }

    const data: any = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.address !== undefined) data.address = dto.address.trim();
    if (dto.city !== undefined) data.city = dto.city.trim();
    if (dto.state !== undefined) data.state = dto.state.trim();
    if (dto.pincode !== undefined) data.pincode = dto.pincode.trim();

    if (dto.isHeadquarters !== undefined) {
      data.isHeadquarters = Boolean(dto.isHeadquarters);
      if (data.isHeadquarters) {
        await this.prisma.branch.updateMany({
          where: {
            organizationId,
            isHeadquarters: true,
            deletedAt: null,
            id: { not: id },
          },
          data: { isHeadquarters: false },
        });
      }
    }

    return this.prisma.branch.update({
      where: { id },
      data,
      include: {
        departments: {
          where: { deletedAt: null },
        },
        _count: {
          select: {
            employees: true,
            departments: true,
          },
        },
      },
    });
  }

  async removeBranch(organizationId: string, id: string) {
    const branch = await this.prisma.branch.findFirst({
      where: { id, organizationId, deletedAt: null },
    });

    if (!branch) {
      throw new NotFoundException(`Branch with ID ${id} not found`);
    }

    const now = new Date();

    // Soft delete the branch
    const updated = await this.prisma.branch.update({
      where: { id },
      data: { deletedAt: now },
    });

    // Soft delete associated departments
    await this.prisma.department.updateMany({
      where: { branchId: id, organizationId, deletedAt: null },
      data: { deletedAt: now },
    });

    return updated;
  }

  async findBranchDepartments(organizationId: string, branchId: string) {
    const branch = await this.prisma.branch.findFirst({
      where: { id: branchId, organizationId, deletedAt: null },
    });

    if (!branch) {
      throw new NotFoundException(`Branch with ID ${branchId} not found`);
    }

    return this.prisma.department.findMany({
      where: {
        branchId,
        organizationId,
        deletedAt: null,
      },
      include: {
        _count: {
          select: { employees: true },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  // ==========================================
  // DEPARTMENT METHODS
  // ==========================================

  async findAllDepartments(organizationId: string) {
    return this.prisma.department.findMany({
      where: {
        organizationId,
        deletedAt: null,
      },
      include: {
        branch: {
          select: {
            id: true,
            name: true,
            city: true,
            isHeadquarters: true,
          },
        },
        _count: {
          select: { employees: true },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async findDepartment(organizationId: string, id: string) {
    const department = await this.prisma.department.findFirst({
      where: {
        id,
        organizationId,
        deletedAt: null,
      },
      include: {
        branch: true,
        _count: {
          select: { employees: true },
        },
      },
    });

    if (!department) {
      throw new NotFoundException(`Department with ID ${id} not found`);
    }

    return department;
  }

  async createDepartment(organizationId: string, dto: CreateDepartmentDto) {
    if (!dto.name || !dto.name.trim()) {
      throw new BadRequestException('Department name is required');
    }
    if (!dto.code || !dto.code.trim()) {
      throw new BadRequestException('Department code is required');
    }

    if (dto.branchId) {
      const branch = await this.prisma.branch.findFirst({
        where: { id: dto.branchId, organizationId, deletedAt: null },
      });
      if (!branch) {
        throw new NotFoundException(`Branch with ID ${dto.branchId} not found`);
      }
    }

    const normalizedCode = dto.code.trim().toUpperCase();

    const existingCode = await this.prisma.department.findFirst({
      where: {
        organizationId,
        code: normalizedCode,
        deletedAt: null,
      },
    });

    if (existingCode) {
      throw new BadRequestException(`Department with code '${normalizedCode}' already exists`);
    }

    return this.prisma.department.create({
      data: {
        organizationId,
        branchId: dto.branchId || null,
        name: dto.name.trim(),
        code: normalizedCode,
        description: dto.description?.trim() || null,
        headUserId: dto.headUserId || null,
      },
      include: {
        branch: {
          select: {
            id: true,
            name: true,
            city: true,
          },
        },
        _count: {
          select: { employees: true },
        },
      },
    });
  }

  async updateDepartment(organizationId: string, id: string, dto: UpdateDepartmentDto) {
    const existing = await this.prisma.department.findFirst({
      where: { id, organizationId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundException(`Department with ID ${id} not found`);
    }

    if (dto.branchId) {
      const branch = await this.prisma.branch.findFirst({
        where: { id: dto.branchId, organizationId, deletedAt: null },
      });
      if (!branch) {
        throw new NotFoundException(`Branch with ID ${dto.branchId} not found`);
      }
    }

    const data: any = {};
    if (dto.name !== undefined) data.name = dto.name.trim();

    if (dto.code !== undefined) {
      const normalizedCode = dto.code.trim().toUpperCase();
      if (normalizedCode !== existing.code) {
        const existingCode = await this.prisma.department.findFirst({
          where: {
            organizationId,
            code: normalizedCode,
            deletedAt: null,
            id: { not: id },
          },
        });
        if (existingCode) {
          throw new BadRequestException(`Department with code '${normalizedCode}' already exists`);
        }
      }
      data.code = normalizedCode;
    }

    if (dto.description !== undefined) {
      data.description = dto.description ? dto.description.trim() : null;
    }
    if (dto.headUserId !== undefined) {
      data.headUserId = dto.headUserId || null;
    }
    if (dto.branchId !== undefined) {
      data.branchId = dto.branchId || null;
    }

    return this.prisma.department.update({
      where: { id },
      data,
      include: {
        branch: {
          select: {
            id: true,
            name: true,
            city: true,
          },
        },
        _count: {
          select: { employees: true },
        },
      },
    });
  }

  async removeDepartment(organizationId: string, id: string) {
    const department = await this.prisma.department.findFirst({
      where: { id, organizationId, deletedAt: null },
    });

    if (!department) {
      throw new NotFoundException(`Department with ID ${id} not found`);
    }

    return this.prisma.department.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
