import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class ExceptionsService {
  constructor(private prisma: PrismaService) {}

  async findAll(organizationId: string, status?: string) {
    const where: any = { organizationId };
    if (status) {
      where.status = status;
    }
    return this.prisma.attendanceException.findMany({
      where,
      include: {
        dailyAttendance: {
          include: {
            employee: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  async resolveException(organizationId: string, exceptionId: string, data: { status: string, notes?: string }, userId: string) {
    const exception = await this.prisma.attendanceException.findFirst({
      where: { id: exceptionId, organizationId }
    });

    if (!exception) {
      throw new NotFoundException('Exception not found');
    }

    return this.prisma.attendanceException.update({
      where: { id: exceptionId },
      data: {
        status: data.status,
        notes: data.notes,
        resolvedBy: userId,
        resolvedAt: new Date()
      }
    });
  }
}
