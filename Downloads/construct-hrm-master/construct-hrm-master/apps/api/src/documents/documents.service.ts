import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class DocumentsService {
  constructor(private prisma: PrismaService) {}

  async getDocuments(organizationId: string) {
    return this.prisma.document.findMany({
      where: { employee: { organizationId } },
      include: { employee: true }
    });
  }

  async getTrainingRecords(organizationId: string) {
    return this.prisma.trainingRecord.findMany({
      where: { organizationId },
      include: { employee: true }
    });
  }

  async getExpiringRecords(organizationId: string, daysThreshold: number = 30) {
    const thresholdDate = new Date();
    thresholdDate.setDate(thresholdDate.getDate() + daysThreshold);

    const expiringDocuments = await this.prisma.document.findMany({
      where: {
        employee: { organizationId },
        expiryDate: { lte: thresholdDate, gte: new Date() },
        status: 'VERIFIED'
      },
      include: { employee: true }
    });

    const expiringTraining = await this.prisma.trainingRecord.findMany({
      where: {
        organizationId,
        expiryDate: { lte: thresholdDate, gte: new Date() },
        status: 'ACTIVE'
      },
      include: { employee: true }
    });

    return { expiringDocuments, expiringTraining };
  }
}
