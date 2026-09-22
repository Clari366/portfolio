import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class ShiftSwapService {
  constructor(private prisma: PrismaService) {}

  async getSwapRequests(orgId: string, status?: string) {
    return this.prisma.shiftSwapRequest.findMany({
      where: { organizationId: orgId, ...(status ? { status } : {}) },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createSwapRequest(orgId: string, data: {
    requesterId: string;
    targetEmployeeId: string;
    requesterRosterId: string;
    targetRosterId: string;
    reason?: string;
  }) {
    // Validate roster entries exist
    const requesterRoster = await this.prisma.roster.findFirst({
      where: { id: data.requesterRosterId, organizationId: orgId },
    });
    const targetRoster = await this.prisma.roster.findFirst({
      where: { id: data.targetRosterId, organizationId: orgId },
    });

    if (!requesterRoster || !targetRoster) {
      throw new NotFoundException('One or both roster entries not found');
    }

    return this.prisma.shiftSwapRequest.create({
      data: {
        organizationId: orgId,
        requesterId: data.requesterId,
        targetEmployeeId: data.targetEmployeeId,
        requesterRosterId: data.requesterRosterId,
        targetRosterId: data.targetRosterId,
        reason: data.reason,
        status: 'PENDING',
      },
    });
  }

  async respondToSwap(orgId: string, id: string, action: 'ACCEPT' | 'REJECT') {
    const swap = await this.prisma.shiftSwapRequest.findFirst({
      where: { id, organizationId: orgId, status: 'PENDING' },
    });
    if (!swap) throw new NotFoundException('Swap request not found or not pending');

    const newStatus = action === 'ACCEPT' ? 'TARGET_ACCEPTED' : 'REJECTED';
    return this.prisma.shiftSwapRequest.update({
      where: { id },
      data: { status: newStatus },
    });
  }

  async approveSwap(orgId: string, id: string) {
    const swap = await this.prisma.shiftSwapRequest.findFirst({
      where: { id, organizationId: orgId, status: 'TARGET_ACCEPTED' },
    });
    if (!swap) throw new NotFoundException('Swap must be accepted by target first');

    // Execute the swap — update both roster entries
    await this.prisma.$transaction([
      this.prisma.roster.update({
        where: { id: swap.requesterRosterId },
        data: { employeeId: swap.targetEmployeeId },
      }),
      this.prisma.roster.update({
        where: { id: swap.targetRosterId },
        data: { employeeId: swap.requesterId },
      }),
      this.prisma.shiftSwapRequest.update({
        where: { id },
        data: { status: 'SUPERVISOR_APPROVED' },
      }),
    ]);

    return { success: true, message: 'Shift swap executed successfully' };
  }

  async cancelSwap(orgId: string, id: string) {
    const swap = await this.prisma.shiftSwapRequest.findFirst({
      where: { id, organizationId: orgId, status: { in: ['PENDING', 'TARGET_ACCEPTED'] } },
    });
    if (!swap) throw new NotFoundException('Cannot cancel this swap');

    return this.prisma.shiftSwapRequest.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
  }
}
