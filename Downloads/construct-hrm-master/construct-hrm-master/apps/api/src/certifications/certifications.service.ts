import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class CertificationsService {
  constructor(private prisma: PrismaService) {}

  async findAll(orgId: string, status?: string) {
    return this.prisma.certification.findMany({
      where: { organizationId: orgId, ...(status ? { status } : {}) },
      include: { employee: { select: { id: true, firstName: true, lastName: true, code: true } } },
      orderBy: { expiryDate: 'asc' },
    });
  }

  async findByEmployee(orgId: string, employeeId: string) {
    return this.prisma.certification.findMany({
      where: { organizationId: orgId, employeeId },
      orderBy: { expiryDate: 'asc' },
    });
  }

  async create(orgId: string, data: any) {
    return this.prisma.certification.create({
      data: {
        organizationId: orgId,
        employeeId: data.employeeId,
        name: data.name,
        issuingBody: data.issuingBody,
        certNumber: data.certNumber,
        issueDate: new Date(data.issueDate),
        expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
        documentUrl: data.documentUrl,
        status: 'ACTIVE',
      },
    });
  }

  async update(orgId: string, id: string, data: any) {
    await this.prisma.certification.findFirstOrThrow({ where: { id, organizationId: orgId } });
    return this.prisma.certification.update({
      where: { id },
      data: {
        ...data,
        issueDate: data.issueDate ? new Date(data.issueDate) : undefined,
        expiryDate: data.expiryDate ? new Date(data.expiryDate) : undefined,
      },
    });
  }

  async getExpiring(orgId: string, daysAhead: number = 30) {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + daysAhead);

    return this.prisma.certification.findMany({
      where: {
        organizationId: orgId,
        status: 'ACTIVE',
        expiryDate: { lte: futureDate, not: null },
      },
      include: { employee: { select: { id: true, firstName: true, lastName: true, code: true } } },
      orderBy: { expiryDate: 'asc' },
    });
  }

  async checkAndUpdateExpired(orgId: string) {
    const now = new Date();
    const expired = await this.prisma.certification.updateMany({
      where: {
        organizationId: orgId,
        status: 'ACTIVE',
        expiryDate: { lte: now },
      },
      data: { status: 'EXPIRED' },
    });
    return { updatedCount: expired.count };
  }
}
