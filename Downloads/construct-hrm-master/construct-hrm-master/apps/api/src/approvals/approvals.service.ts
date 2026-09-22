import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class ApprovalService {
  private readonly logger = new Logger(ApprovalService.name);

  constructor(private prisma: PrismaService) {}

  // ========== CHAINS (Admin) ==========
  async getChains(orgId: string) {
    return this.prisma.approvalChain.findMany({
      where: { organizationId: orgId },
      include: { steps: { orderBy: { stepOrder: 'asc' } } },
    });
  }

  async createChain(orgId: string, data: { name: string; entityType: string; steps: { approverRole: string; isRequired?: boolean; autoApproveAfterHours?: number }[] }) {
    return this.prisma.approvalChain.create({
      data: {
        organizationId: orgId,
        name: data.name,
        entityType: data.entityType,
        steps: {
          create: data.steps.map((s, i) => ({
            stepOrder: i + 1,
            approverRole: s.approverRole,
            isRequired: s.isRequired ?? true,
            autoApproveAfterHours: s.autoApproveAfterHours,
          })),
        },
      },
      include: { steps: { orderBy: { stepOrder: 'asc' } } },
    });
  }

  async deleteChain(orgId: string, chainId: string) {
    await this.prisma.approvalChain.findFirstOrThrow({ where: { id: chainId, organizationId: orgId } });
    return this.prisma.approvalChain.delete({ where: { id: chainId } });
  }

  // ========== REQUESTS ==========
  async submitForApproval(orgId: string, data: { entityType: string; entityId: string; requesterId: string; targetEmployeeId?: string }) {
    // Find the chain for this entity type
    const chain = await this.prisma.approvalChain.findFirst({
      where: { organizationId: orgId, entityType: data.entityType, isActive: true },
      include: { steps: { orderBy: { stepOrder: 'asc' } } },
    });

    if (!chain || chain.steps.length === 0) {
      // No approval chain configured — auto-approve
      this.logger.log(`No approval chain for ${data.entityType}, auto-approving`);
      return { autoApproved: true, entityType: data.entityType, entityId: data.entityId };
    }

    const firstStep = chain.steps[0];
    let assignedApproverId: string | null = null;

    // Dynamic resolution based on role
    if (data.targetEmployeeId && firstStep.approverRole === 'SUPERVISOR') {
      const activeAssignment = await this.prisma.workAssignment.findFirst({
        where: {
          organizationId: orgId,
          employeeId: data.targetEmployeeId,
          status: 'IN_PROGRESS',
        },
      });
      if (activeAssignment?.supervisorId) {
        assignedApproverId = activeAssignment.supervisorId;
      }
    } else if (data.targetEmployeeId && firstStep.approverRole === 'SITE_MANAGER') {
      const activeAssignment = await this.prisma.workAssignment.findFirst({
        where: {
          organizationId: orgId,
          employeeId: data.targetEmployeeId,
          status: 'IN_PROGRESS',
        },
        include: { site: true },
      });
      if (activeAssignment?.site?.managerId) {
        assignedApproverId = activeAssignment.site.managerId;
      }
    }

    return this.prisma.approvalRequest.create({
      data: {
        organizationId: orgId,
        chainId: chain.id,
        entityType: data.entityType,
        entityId: data.entityId,
        requesterId: data.requesterId,
        targetEmployeeId: data.targetEmployeeId,
        assignedApproverId,
        currentStep: 1,
        status: 'PENDING',
      },
      include: { chain: { include: { steps: true } }, actions: true },
    });
  }

  async getPendingApprovals(orgId: string, userRole: string, userId?: string) {
    const requests = await this.prisma.approvalRequest.findMany({
      where: {
        organizationId: orgId,
        status: { in: ['PENDING', 'IN_PROGRESS'] },
      },
      include: {
        chain: { include: { steps: { orderBy: { stepOrder: 'asc' } } } },
        actions: { orderBy: { createdAt: 'desc' } },
      },
    });

    // OWNER can see and approve everything
    if (userRole === 'OWNER') {
      return requests;
    }

    return requests.filter((req) => {
      // If specifically assigned to this user (or delegated to this user)
      if (userId && (req.assignedApproverId === userId || req.delegatedToUserId === userId)) {
        return true;
      }

      const currentStep = req.chain.steps.find((s) => s.stepOrder === req.currentStep);
      if (!currentStep) return false;

      // Role match if not explicitly assigned to someone else
      if (!req.assignedApproverId) {
        if (currentStep.approverRole === userRole) return true;
        if (userRole === 'HR_ADMIN' && ['HR_ADMIN', 'HR_MANAGER'].includes(currentStep.approverRole)) return true;
      }

      return false;
    });
  }

  async getAllRequests(orgId: string, status?: string) {
    return this.prisma.approvalRequest.findMany({
      where: {
        organizationId: orgId,
        ...(status ? { status } : {}),
      },
      include: {
        chain: true,
        actions: { orderBy: { createdAt: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async takeAction(orgId: string, requestId: string, data: { actorId: string; actorRole: string; action: 'APPROVE' | 'REJECT' | 'SKIP' | 'ESCALATE'; comments?: string }) {
    const request = await this.prisma.approvalRequest.findFirst({
      where: { id: requestId, organizationId: orgId },
      include: { chain: { include: { steps: { orderBy: { stepOrder: 'asc' } } } } },
    });

    if (!request) throw new NotFoundException('Approval request not found');
    if (!['PENDING', 'IN_PROGRESS'].includes(request.status)) {
      throw new BadRequestException(`Request is already ${request.status}`);
    }

    const currentStep = request.chain.steps.find((s) => s.stepOrder === request.currentStep);
    if (!currentStep) throw new BadRequestException('Invalid step');

    // Check role matches
    if (currentStep.approverRole !== data.actorRole && data.actorRole !== 'OWNER') {
      throw new BadRequestException(`Step requires role ${currentStep.approverRole}, you have ${data.actorRole}`);
    }

    // Record the action
    await this.prisma.approvalAction.create({
      data: {
        requestId: request.id,
        stepOrder: request.currentStep,
        actorId: data.actorId,
        actorRole: data.actorRole,
        action: data.action,
        comments: data.comments,
      },
    });

    if (data.action === 'REJECT') {
      return this.prisma.approvalRequest.update({
        where: { id: requestId },
        data: { status: 'REJECTED' },
        include: { actions: true },
      });
    }

    if (data.action === 'APPROVE' || data.action === 'SKIP') {
      const nextStepOrder = request.currentStep + 1;
      const nextStep = request.chain.steps.find((s) => s.stepOrder === nextStepOrder);

      if (!nextStep) {
        // Last step — fully approved
        return this.prisma.approvalRequest.update({
          where: { id: requestId },
          data: { status: 'APPROVED', currentStep: request.currentStep },
          include: { actions: true },
        });
      } else {
        // Advance to next step
        return this.prisma.approvalRequest.update({
          where: { id: requestId },
          data: { status: 'IN_PROGRESS', currentStep: nextStepOrder },
          include: { actions: true },
        });
      }
    }

    return request;
  }

  // ========== SEED DEFAULT CHAINS ==========
  async seedDefaultChains(orgId: string) {
    const defaults = [
      {
        name: 'Leave Approval',
        entityType: 'LEAVE_REQUEST',
        steps: [
          { approverRole: 'SUPERVISOR', isRequired: true },
          { approverRole: 'HR_MANAGER', isRequired: true },
        ],
      },
      {
        name: 'Advance Approval',
        entityType: 'ADVANCE',
        steps: [
          { approverRole: 'HR_MANAGER', isRequired: true },
          { approverRole: 'PAYROLL_ADMIN', isRequired: true },
        ],
      },
      {
        name: 'Exit Approval',
        entityType: 'EXIT_REQUEST',
        steps: [
          { approverRole: 'HR_MANAGER', isRequired: true },
          { approverRole: 'HR_ADMIN', isRequired: true },
          { approverRole: 'OWNER', isRequired: true },
        ],
      },
      {
        name: 'Shift Swap Approval',
        entityType: 'SHIFT_SWAP',
        steps: [
          { approverRole: 'SUPERVISOR', isRequired: true },
        ],
      },
    ];

    const created = [];
    for (const def of defaults) {
      try {
        const chain = await this.createChain(orgId, def);
        created.push(chain);
      } catch {
        // Already exists for this entityType — skip
      }
    }
    return created;
  }
}
