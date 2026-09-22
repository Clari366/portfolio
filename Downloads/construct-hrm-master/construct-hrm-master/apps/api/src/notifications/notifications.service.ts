import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

// Domain events that auto-trigger notifications
export type DomainEvent =
  | 'LEAVE_REQUESTED'
  | 'LEAVE_APPROVED'
  | 'LEAVE_REJECTED'
  | 'ADVANCE_REQUESTED'
  | 'ADVANCE_APPROVED'
  | 'PAYROLL_GENERATED'
  | 'PAYROLL_APPROVED'
  | 'DOCUMENT_EXPIRING'
  | 'CERTIFICATION_EXPIRING'
  | 'SHIFT_SWAP_REQUESTED'
  | 'SHIFT_SWAP_APPROVED'
  | 'ONBOARDING_ASSIGNED'
  | 'EXIT_INITIATED'
  | 'TRAINING_ASSIGNED'
  | 'TRAINING_OVERDUE'
  | 'ATTENDANCE_EXCEPTION'
  | 'MUSTER_SUBMITTED';

// Event → notification template mapping
const EVENT_TEMPLATES: Record<DomainEvent, { title: string; type: string; targetRoles?: string[] }> = {
  LEAVE_REQUESTED: { title: 'New Leave Request', type: 'ALERT', targetRoles: ['HR_MANAGER', 'SUPERVISOR'] },
  LEAVE_APPROVED: { title: 'Leave Approved', type: 'INFO' },
  LEAVE_REJECTED: { title: 'Leave Rejected', type: 'ALERT' },
  ADVANCE_REQUESTED: { title: 'New Advance Request', type: 'ALERT', targetRoles: ['HR_MANAGER', 'PAYROLL_ADMIN'] },
  ADVANCE_APPROVED: { title: 'Advance Approved', type: 'INFO' },
  PAYROLL_GENERATED: { title: 'Payroll Run Generated', type: 'INFO', targetRoles: ['OWNER', 'HR_ADMIN', 'PAYROLL_ADMIN'] },
  PAYROLL_APPROVED: { title: 'Payroll Run Approved', type: 'INFO', targetRoles: ['OWNER', 'FINANCE'] },
  DOCUMENT_EXPIRING: { title: 'Document Expiring Soon', type: 'REMINDER', targetRoles: ['HR_ADMIN', 'SAFETY_OFFICER'] },
  CERTIFICATION_EXPIRING: { title: 'Certification Expiring', type: 'REMINDER', targetRoles: ['HR_ADMIN', 'SAFETY_OFFICER'] },
  SHIFT_SWAP_REQUESTED: { title: 'Shift Swap Request', type: 'ALERT', targetRoles: ['SUPERVISOR'] },
  SHIFT_SWAP_APPROVED: { title: 'Shift Swap Approved', type: 'INFO' },
  ONBOARDING_ASSIGNED: { title: 'Onboarding Assigned', type: 'INFO' },
  EXIT_INITIATED: { title: 'Exit Process Initiated', type: 'ALERT', targetRoles: ['HR_ADMIN', 'HR_MANAGER'] },
  TRAINING_ASSIGNED: { title: 'Training Assigned', type: 'INFO' },
  TRAINING_OVERDUE: { title: 'Training Overdue', type: 'ALERT', targetRoles: ['HR_ADMIN', 'SAFETY_OFFICER'] },
  ATTENDANCE_EXCEPTION: { title: 'Attendance Exception', type: 'ALERT', targetRoles: ['HR_MANAGER', 'SUPERVISOR'] },
  MUSTER_SUBMITTED: { title: 'Muster Roll Submitted', type: 'INFO', targetRoles: ['HR_ADMIN', 'PROJECT_MANAGER'] },
};

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private prisma: PrismaService) {}

  async getNotifications(organizationId: string, limit: number = 50) {
    return this.prisma.notification.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      take: limit
    });
  }

  async getUnreadCount(organizationId: string, userId?: string) {
    const count = await this.prisma.notification.count({
      where: { organizationId, read: false, ...(userId ? { userId } : {}) },
    });
    return { unreadCount: count };
  }

  async markAsRead(organizationId: string, notificationId: string) {
    const notif = await this.prisma.notification.findFirst({
      where: { id: notificationId, organizationId }
    });
    if (!notif) return null;
    return this.prisma.notification.update({
      where: { id: notificationId },
      data: { read: true }
    });
  }

  async markAllAsRead(organizationId: string, userId?: string) {
    const updated = await this.prisma.notification.updateMany({
      where: { organizationId, read: false, ...(userId ? { userId } : {}) },
      data: { read: true },
    });
    return { updatedCount: updated.count };
  }

  async sendNotification(data: {
    organizationId: string;
    userId?: string;
    employeeId?: string;
    title: string;
    body: string;
    type: string;
    fallbackSms?: boolean;
  }) {
    const sentViaSms = data.fallbackSms || false;

    if (sentViaSms) {
      this.logger.log(`[SMS MOCK] Sending SMS to employee ${data.employeeId}: ${data.title} - ${data.body}`);
    } else {
      this.logger.log(`[PUSH MOCK] Sending push to user/employee: ${data.title}`);
    }

    return this.prisma.notification.create({
      data: {
        organizationId: data.organizationId,
        userId: data.userId,
        employeeId: data.employeeId,
        title: data.title,
        body: data.body,
        type: data.type,
        sentViaSms,
        read: false
      }
    });
  }

  /**
   * Event-driven notification dispatcher.
   * Call this from any service when a domain event occurs.
   */
  async dispatchEvent(orgId: string, event: DomainEvent, context: {
    employeeId?: string;
    userId?: string;
    body: string;
    entityId?: string;
  }) {
    const template = EVENT_TEMPLATES[event];
    if (!template) {
      this.logger.warn(`No template for event ${event}`);
      return null;
    }

    this.logger.log(`[EVENT] ${event}: ${context.body}`);

    // If the event has a specific target (employee/user), notify them directly
    if (context.employeeId || context.userId) {
      await this.sendNotification({
        organizationId: orgId,
        userId: context.userId,
        employeeId: context.employeeId,
        title: template.title,
        body: context.body,
        type: template.type,
      });
    }

    // Also notify target roles by creating org-wide notifications
    if (template.targetRoles && template.targetRoles.length > 0) {
      // Get users with target roles
      const members = await this.prisma.organizationMember.findMany({
        where: {
          organizationId: orgId,
          role: { in: template.targetRoles },
        },
      });

      for (const member of members) {
        if (member.userId !== context.userId) { // Don't notify the requester
          await this.sendNotification({
            organizationId: orgId,
            userId: member.userId,
            title: template.title,
            body: context.body,
            type: template.type,
          });
        }
      }
    }

    return { event, dispatched: true };
  }

  /**
   * Check for expiring documents and certifications, dispatch notifications
   */
  async checkExpiringItems(orgId: string, daysAhead: number = 30) {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + daysAhead);

    // Check documents
    const expiringDocs = await this.prisma.document.findMany({
      where: {
        employee: { organizationId: orgId },
        expiryDate: { lte: futureDate, gt: new Date() },
      },
      include: { employee: true },
    });

    for (const doc of expiringDocs) {
      await this.dispatchEvent(orgId, 'DOCUMENT_EXPIRING', {
        employeeId: doc.employeeId,
        body: `Document (${doc.type}) for ${doc.employee.firstName} ${doc.employee.lastName} expires on ${doc.expiryDate?.toISOString().split('T')[0]}`,
      });
    }

    // Check certifications / training
    const expiringTraining = await this.prisma.trainingRecord.findMany({
      where: {
        organizationId: orgId,
        status: 'ACTIVE',
        expiryDate: { lte: futureDate, gt: new Date() },
      },
      include: { employee: true },
    });

    for (const item of expiringTraining) {
      await this.dispatchEvent(orgId, 'CERTIFICATION_EXPIRING', {
        employeeId: item.employeeId,
        body: `Certification/Training "${item.name}" for ${item.employee.firstName} ${item.employee.lastName} expires on ${item.expiryDate?.toISOString().split('T')[0]}`,
      });
    }

    return {
      expiringDocuments: expiringDocs.length,
      expiringCertifications: expiringTraining.length,
    };
  }
}
