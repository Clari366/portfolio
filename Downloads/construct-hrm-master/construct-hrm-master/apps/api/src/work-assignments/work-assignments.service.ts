import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class WorkAssignmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(organizationId: string, data: any) {
    // If there's an existing active assignment for this employee, close it
    if (data.employeeId) {
      await this.prisma.workAssignment.updateMany({
        where: {
          organizationId,
          employeeId: data.employeeId,
          status: 'ACTIVE',
        },
        data: {
          status: 'TRANSFERRED',
          effectiveTo: data.effectiveFrom ? new Date(data.effectiveFrom) : new Date(),
        },
      });
    }

    return this.prisma.workAssignment.create({
      data: {
        organizationId,
        employeeId: data.employeeId,
        projectId: data.projectId,
        siteId: data.siteId,
        zoneId: data.zoneId || null,
        tradeId: data.tradeId || null,
        contractorId: data.contractorId || null,
        shiftTemplateId: data.shiftTemplateId || null,
        supervisorId: data.supervisorId || null,
        title: data.title || 'Site Construction Assignment',
        description: data.description || null,
        status: data.status || 'ACTIVE',
        effectiveFrom: data.effectiveFrom ? new Date(data.effectiveFrom) : new Date(),
        effectiveTo: data.effectiveTo ? new Date(data.effectiveTo) : null,
      },
      include: {
        employee: true,
        project: true,
        site: true,
        zone: true,
        trade: true,
        contractor: true,
        shiftTemplate: true,
      },
    });
  }

  async findAll(organizationId: string, query: any = {}) {
    const { projectId, siteId, zoneId, supervisorId, tradeId, status, employeeId } = query;

    return this.prisma.workAssignment.findMany({
      where: {
        organizationId,
        ...(projectId ? { projectId } : {}),
        ...(siteId ? { siteId } : {}),
        ...(zoneId ? { zoneId } : {}),
        ...(supervisorId ? { supervisorId } : {}),
        ...(tradeId ? { tradeId } : {}),
        ...(status ? { status } : {}),
        ...(employeeId ? { employeeId } : {}),
      },
      include: {
        employee: true,
        project: true,
        site: true,
        zone: true,
        trade: true,
        contractor: true,
        shiftTemplate: true,
      },
      orderBy: { effectiveFrom: 'desc' },
    });
  }

  async findOne(organizationId: string, id: string) {
    const assignment = await this.prisma.workAssignment.findFirst({
      where: { id, organizationId },
      include: {
        employee: true,
        project: true,
        site: true,
        zone: true,
        trade: true,
        contractor: true,
        shiftTemplate: true,
      },
    });

    if (!assignment) {
      throw new NotFoundException('Work assignment not found');
    }
    return assignment;
  }

  async getActiveByWorker(organizationId: string, employeeId: string) {
    return this.prisma.workAssignment.findFirst({
      where: {
        organizationId,
        employeeId,
        status: 'ACTIVE',
      },
      include: {
        employee: true,
        project: true,
        site: true,
        zone: true,
        trade: true,
        shiftTemplate: true,
      },
      orderBy: { effectiveFrom: 'desc' },
    });
  }

  async transfer(organizationId: string, id: string, transferData: any) {
    const existing = await this.findOne(organizationId, id);

    const effectiveDate = transferData.effectiveFrom
      ? new Date(transferData.effectiveFrom)
      : new Date();

    // Mark current assignment as TRANSFERRED
    const previousAssignment = await this.prisma.workAssignment.update({
      where: { id: existing.id },
      data: {
        status: 'TRANSFERRED',
        effectiveTo: effectiveDate,
      },
    });

    // Create the new active assignment
    const newAssignment = await this.prisma.workAssignment.create({
      data: {
        organizationId,
        employeeId: existing.employeeId,
        projectId: transferData.projectId || existing.projectId,
        siteId: transferData.siteId || existing.siteId,
        zoneId: transferData.zoneId !== undefined ? transferData.zoneId : existing.zoneId,
        tradeId: transferData.tradeId || existing.tradeId,
        contractorId: transferData.contractorId || existing.contractorId,
        shiftTemplateId: transferData.shiftTemplateId || existing.shiftTemplateId,
        supervisorId: transferData.supervisorId || existing.supervisorId,
        title: transferData.title || `Transferred: ${existing.title}`,
        description: transferData.description || existing.description,
        status: 'ACTIVE',
        effectiveFrom: effectiveDate,
      },
      include: {
        employee: true,
        project: true,
        site: true,
        zone: true,
        trade: true,
        contractor: true,
        shiftTemplate: true,
      },
    });

    return {
      previousAssignment,
      newAssignment,
    };
  }

  async getSupervisors(organizationId: string) {
    const members = await this.prisma.organizationMember.findMany({
      where: {
        organizationId,
        role: {
          in: ['SUPERVISOR', 'SITE_MANAGER', 'PROJECT_MANAGER', 'OWNER', 'HR_ADMIN', 'HR_MANAGER'],
        },
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            isActive: true,
          },
        },
      },
    });

    return members
      .filter((m) => m.user && m.user.isActive)
      .map((m) => ({
        id: m.user.id,
        name: `${m.user.firstName} ${m.user.lastName}`.trim(),
        email: m.user.email,
        role: m.role,
      }));
  }

  async remove(organizationId: string, id: string) {
    const assignment = await this.findOne(organizationId, id);
    return this.prisma.workAssignment.delete({
      where: { id: assignment.id },
    });
  }
}
