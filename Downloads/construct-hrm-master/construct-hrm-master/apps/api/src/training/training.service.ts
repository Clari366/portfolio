import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class TrainingService {
  constructor(private prisma: PrismaService) {}

  async getAssignments(orgId: string, status?: string) {
    return this.prisma.trainingAssignment.findMany({
      where: { organizationId: orgId, ...(status ? { status } : {}) },
      include: {
        employee: { select: { id: true, firstName: true, lastName: true, code: true } },
        training: { select: { id: true, name: true, provider: true } },
      },
      orderBy: { dueDate: 'asc' },
    });
  }

  async assignTraining(orgId: string, data: {
    employeeId: string;
    trainingId: string;
    assignedBy: string;
    dueDate?: string;
    notes?: string;
  }) {
    return this.prisma.trainingAssignment.create({
      data: {
        organizationId: orgId,
        employeeId: data.employeeId,
        trainingId: data.trainingId,
        assignedBy: data.assignedBy,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        notes: data.notes,
        status: 'ASSIGNED',
      },
    });
  }

  async bulkAssign(orgId: string, data: {
    trainingId: string;
    employeeIds: string[];
    assignedBy: string;
    dueDate?: string;
  }) {
    const assignments = await this.prisma.trainingAssignment.createMany({
      data: data.employeeIds.map((empId) => ({
        organizationId: orgId,
        employeeId: empId,
        trainingId: data.trainingId,
        assignedBy: data.assignedBy,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        status: 'ASSIGNED',
      })),
    });
    return { createdCount: assignments.count };
  }

  async updateStatus(orgId: string, id: string, status: string) {
    await this.prisma.trainingAssignment.findFirstOrThrow({ where: { id, organizationId: orgId } });
    const data: any = { status };
    if (status === 'COMPLETED') {
      data.completedAt = new Date();
    }
    return this.prisma.trainingAssignment.update({ where: { id }, data });
  }

  async getOverdue(orgId: string) {
    const now = new Date();
    return this.prisma.trainingAssignment.findMany({
      where: {
        organizationId: orgId,
        status: { in: ['ASSIGNED', 'IN_PROGRESS'] },
        dueDate: { lt: now },
      },
      include: {
        employee: { select: { id: true, firstName: true, lastName: true, code: true } },
        training: { select: { id: true, name: true } },
      },
    });
  }

  async markOverdue(orgId: string) {
    const now = new Date();
    const updated = await this.prisma.trainingAssignment.updateMany({
      where: {
        organizationId: orgId,
        status: { in: ['ASSIGNED', 'IN_PROGRESS'] },
        dueDate: { lt: now },
      },
      data: { status: 'OVERDUE' },
    });
    return { updatedCount: updated.count };
  }
}
