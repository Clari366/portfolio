import { Injectable, NotFoundException, BadRequestException, ForbiddenException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class LeaveService {
  private readonly logger = new Logger(LeaveService.name);

  constructor(private prisma: PrismaService) {}

  // =========================================================================
  // 1. LEAVE TYPES & POLICIES
  // =========================================================================

  async getTypes(organizationId: string) {
    return this.prisma.leaveType.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async createType(organizationId: string, data: any) {
    return this.prisma.leaveType.create({
      data: {
        organizationId,
        name: data.name,
        code: data.code || data.name.substring(0, 3).toUpperCase(),
        description: data.description || null,
        isPaid: data.isPaid ?? false,
        requiresProof: data.requiresProof ?? false,
        annualAllocation: data.annualAllocation !== undefined ? parseInt(data.annualAllocation, 10) : 0,
        carryForward: Boolean(data.carryForward),
        maxCarryForward: data.maxCarryForward !== undefined ? parseInt(data.maxCarryForward, 10) : 0,
      },
    });
  }

  async updateType(organizationId: string, id: string, data: any) {
    const existing = await this.prisma.leaveType.findFirst({
      where: { id, organizationId },
    });
    if (!existing) throw new NotFoundException('Leave type not found');

    return this.prisma.leaveType.update({
      where: { id },
      data: {
        ...(data.name ? { name: data.name } : {}),
        ...(data.code ? { code: data.code } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.isPaid !== undefined ? { isPaid: Boolean(data.isPaid) } : {}),
        ...(data.requiresProof !== undefined ? { requiresProof: Boolean(data.requiresProof) } : {}),
        ...(data.annualAllocation !== undefined ? { annualAllocation: parseInt(data.annualAllocation, 10) } : {}),
        ...(data.carryForward !== undefined ? { carryForward: Boolean(data.carryForward) } : {}),
        ...(data.maxCarryForward !== undefined ? { maxCarryForward: parseInt(data.maxCarryForward, 10) } : {}),
      },
    });
  }

  // =========================================================================
  // 2. LEAVE REQUESTS RETRIEVAL & FILTERING
  // =========================================================================

  async getRequests(
    organizationId: string,
    status?: string,
    user?: any,
    userRole?: string,
    employeeId?: string,
  ) {
    const where: any = { organizationId };

    if (status && status !== 'ALL') {
      where.status = status;
    }

    if (employeeId) {
      where.employeeId = employeeId;
    }

    if (userRole === 'EMPLOYEE' && user?.id) {
      where.employee = { userId: user.id };
    } else if (userRole === 'SUPERVISOR' && user?.id) {
      const assignments = await this.prisma.workAssignment.findMany({
        where: { organizationId, supervisorId: user.id, status: 'IN_PROGRESS' },
        select: { employeeId: true },
      });
      const crewIds = assignments.map((a) => a.employeeId);
      where.employeeId = { in: crewIds };
    }

    return this.prisma.leaveRequest.findMany({
      where,
      include: {
        employee: {
          include: {
            trade: true,
            contractor: true,
          },
        },
        leaveType: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // =========================================================================
  // 3. LEAVE APPLICATION ENGINE
  // =========================================================================

  async requestLeave(organizationId: string, employeeId: string, data: any, actorUser?: any) {
    const leaveType = await this.prisma.leaveType.findFirst({
      where: { id: data.leaveTypeId, organizationId },
    });
    if (!leaveType) throw new NotFoundException('Leave type not found');

    const employee = await this.prisma.employee.findFirst({
      where: { id: employeeId, organizationId },
      include: { trade: true },
    });
    if (!employee) throw new NotFoundException('Employee not found');

    if (leaveType.requiresProof && !data.proofDocumentUrl) {
      throw new BadRequestException(`Supporting proof/medical document is mandatory for ${leaveType.name}`);
    }

    const startDate = new Date(data.startDate);
    const endDate = new Date(data.endDate);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      throw new BadRequestException('Invalid start or end date format');
    }

    // Zero out time components to compare calendar days cleanly
    startDate.setUTCHours(0, 0, 0, 0);
    endDate.setUTCHours(0, 0, 0, 0);

    if (endDate < startDate) {
      throw new BadRequestException('End date cannot be earlier than start date');
    }

    const isHalfDay = Boolean(data.isHalfDay || data.halfDay);
    if (isHalfDay && startDate.getTime() !== endDate.getTime()) {
      throw new BadRequestException('Half-day leave can only be applied for a single calendar day');
    }

    // 1. Calculate net working days (excluding Sundays and official public holidays)
    let netWorkingDays = 0;
    if (isHalfDay) {
      netWorkingDays = 0.5;
    } else {
      // Query official organization holidays within this date range
      const holidays = await this.prisma.holiday.findMany({
        where: {
          organizationId,
          date: { gte: startDate, lte: endDate },
          isOptional: false,
        },
      });
      const holidayDates = new Set(holidays.map((h) => h.date.toISOString().split('T')[0]));

      const curr = new Date(startDate);
      while (curr <= endDate) {
        const dayOfWeek = curr.getUTCDay(); // 0 = Sunday
        const dateKey = curr.toISOString().split('T')[0];

        // Sunday is standard construction weekly off; holidays are excluded from leave quota
        const isSunday = dayOfWeek === 0;
        const isHoliday = holidayDates.has(dateKey);

        if (!isSunday && !isHoliday) {
          netWorkingDays += 1;
        }

        curr.setUTCDate(curr.getUTCDate() + 1);
      }

      // If user provided a positive days override and no working days found, enforce minimum
      if (netWorkingDays === 0) {
        netWorkingDays = 1; // Minimum 1 calendar day if spanning entirely over rest days
      }
    }

    const requestedDays = data.days !== undefined ? parseFloat(data.days) : netWorkingDays;
    if (requestedDays <= 0) {
      throw new BadRequestException('Requested leave duration must be greater than 0');
    }

    // 2. Overlap collision check: ensure employee doesn't have an active or approved leave for overlapping dates
    const overlapping = await this.prisma.leaveRequest.findFirst({
      where: {
        organizationId,
        employeeId,
        status: { in: ['PENDING', 'SUPERVISOR_APPROVED', 'HR_APPROVED'] },
        startDate: { lte: endDate },
        endDate: { gte: startDate },
      },
      include: { leaveType: true },
    });

    if (overlapping) {
      const fromStr = new Date(overlapping.startDate).toISOString().split('T')[0];
      const toStr = new Date(overlapping.endDate).toISOString().split('T')[0];
      throw new BadRequestException(
        `Leave overlap collision: ${employee.firstName} already has an active leave request (${overlapping.status.replace('_', ' ')}) for ${overlapping.leaveType.name} from ${fromStr} to ${toStr}.`,
      );
    }

    // 3. Balance verification & reservation
    const year = startDate.getUTCFullYear();
    let balance = null;

    if (leaveType.isPaid) {
      balance = await this.prisma.leaveBalance.findUnique({
        where: {
          employeeId_leaveTypeId_year: {
            employeeId,
            leaveTypeId: leaveType.id,
            year,
          },
        },
      });

      if (!balance) {
        balance = await this.prisma.leaveBalance.create({
          data: {
            organizationId,
            employeeId,
            leaveTypeId: leaveType.id,
            year,
            allocated: leaveType.annualAllocation ?? 0,
            used: 0,
            pending: 0,
            carriedForward: 0,
          },
        });
      }

      const availableDays = balance.allocated + balance.carriedForward - (balance.used + balance.pending);
      if (requestedDays > availableDays) {
        throw new BadRequestException(
          `Insufficient leave balance for ${leaveType.name}. Available: ${availableDays} days, requested: ${requestedDays} days.`,
        );
      }
    }

    // 4. Multi-tier Approval Routing resolution
    // Check if worker has an active work assignment with a supervisor or site manager
    const activeAssignment = await this.prisma.workAssignment.findFirst({
      where: { organizationId, employeeId, status: 'IN_PROGRESS' },
      include: { site: true },
    });
    const supervisorUserId = activeAssignment?.supervisorId || activeAssignment?.site?.managerId || null;

    // Check if an ApprovalChain exists for LEAVE_REQUEST
    let approvalChain = await this.prisma.approvalChain.findFirst({
      where: { organizationId, entityType: 'LEAVE_REQUEST', isActive: true },
      include: { steps: { orderBy: { stepOrder: 'asc' } } },
    });

    if (!approvalChain) {
      // Seed default leave approval chain
      approvalChain = await this.prisma.approvalChain.create({
        data: {
          organizationId,
          name: 'Standard Leave Approval',
          entityType: 'LEAVE_REQUEST',
          steps: {
            create: [
              { stepOrder: 1, approverRole: 'SUPERVISOR', isRequired: true },
              { stepOrder: 2, approverRole: 'HR_ADMIN', isRequired: true },
            ],
          },
        },
        include: { steps: { orderBy: { stepOrder: 'asc' } } },
      });
    }

    // Execute atomic creation & balance reservation
    return this.prisma.$transaction(async (tx) => {
      // Reserve pending balance if paid leave
      if (balance) {
        await tx.leaveBalance.update({
          where: { id: balance.id },
          data: { pending: balance.pending + requestedDays },
        });
      }

      // Create LeaveRequest
      const leaveRequest = await tx.leaveRequest.create({
        data: {
          organizationId,
          employeeId,
          leaveTypeId: leaveType.id,
          startDate,
          endDate,
          days: requestedDays,
          halfDay: isHalfDay ? (data.halfDay || 'FIRST_HALF') : null,
          reason: data.reason || null,
          proofDocumentUrl: data.proofDocumentUrl || null,
          status: 'PENDING',
        },
        include: {
          employee: {
            include: { trade: true },
          },
          leaveType: true,
        },
      });

      // Create linked ApprovalRequest
      await tx.approvalRequest.create({
        data: {
          organizationId,
          chainId: approvalChain!.id,
          entityType: 'LEAVE_REQUEST',
          entityId: leaveRequest.id,
          requesterId: actorUser?.id || employee.userId || 'SYSTEM',
          targetEmployeeId: employee.id,
          assignedApproverId: supervisorUserId,
          currentStep: 1,
          status: 'PENDING',
        },
      });

      // Dispatch notification to supervisor if assigned
      if (supervisorUserId) {
        await tx.notification.create({
          data: {
            organizationId,
            userId: supervisorUserId,
            title: `New Leave Application: ${employee.firstName} ${employee.lastName}`,
            body: `${employee.firstName} (${employee.trade?.name || 'Worker'}) applied for ${requestedDays} day(s) ${leaveType.name} from ${startDate.toISOString().split('T')[0]} to ${endDate.toISOString().split('T')[0]}.`,
            type: 'LEAVE_REQUEST',
          },
        }).catch((err) => this.logger.warn(`Notification error: ${err.message}`));
      }

      // Audit Log
      await tx.auditLog.create({
        data: {
          organizationId,
          userId: actorUser?.id || null,
          entityType: 'LEAVE_REQUEST',
          entityId: leaveRequest.id,
          action: 'CREATE',
          changes: JSON.stringify({
            employeeId,
            leaveType: leaveType.name,
            days: requestedDays,
            startDate,
            endDate,
          }),
        },
      }).catch((err) => this.logger.warn(`AuditLog error: ${err.message}`));

      return leaveRequest;
    });
  }

  // =========================================================================
  // 4. TWO-TIER APPROVAL ENGINE
  // =========================================================================

  async approveLeave(
    organizationId: string,
    requestId: string,
    level: 'SUPERVISOR' | 'HR' | 'DIRECT' = 'HR',
    actorUser?: any,
    actorRole?: string,
    comments?: string,
  ) {
    const request = await this.prisma.leaveRequest.findFirst({
      where: { id: requestId, organizationId },
      include: {
        employee: { include: { trade: true } },
        leaveType: true,
      },
    });

    if (!request) throw new NotFoundException('Leave request not found');

    if (request.status === 'HR_APPROVED') {
      return request; // Already fully approved
    }

    const isSupervisorClearance = level === 'SUPERVISOR' && request.status === 'PENDING';
    const isHrApproval = level === 'HR' || level === 'DIRECT' || request.status === 'SUPERVISOR_APPROVED' || actorRole === 'OWNER' || actorRole === 'HR_ADMIN';

    const nextStatus = isSupervisorClearance ? 'SUPERVISOR_APPROVED' : 'HR_APPROVED';
    const year = new Date(request.startDate).getUTCFullYear();

    return this.prisma.$transaction(async (tx) => {
      // If Tier 1 (Supervisor Clearance)
      if (isSupervisorClearance) {
        // Update LeaveRequest
        const updated = await tx.leaveRequest.update({
          where: { id: requestId },
          data: { status: 'SUPERVISOR_APPROVED' },
          include: { employee: true, leaveType: true },
        });

        // Advance linked ApprovalRequest
        const approvalReq = await tx.approvalRequest.findFirst({
          where: { organizationId, entityType: 'LEAVE_REQUEST', entityId: requestId },
        });
        if (approvalReq) {
          await tx.approvalRequest.update({
            where: { id: approvalReq.id },
            data: { currentStep: 2, status: 'IN_PROGRESS' },
          });
          await tx.approvalAction.create({
            data: {
              requestId: approvalReq.id,
              stepOrder: 1,
              actorId: actorUser?.id || 'SYSTEM',
              actorRole: actorRole || 'SUPERVISOR',
              action: 'APPROVE',
              comments: comments || 'Supervisor operational clearance granted.',
            },
          });
        }

        return updated;
      }

      // Tier 2 (HR Validation & Final Approval)
      if (isHrApproval) {
        // 1. Balance deduction: transfer from pending to used
        if (request.leaveType.isPaid) {
          const balance = await tx.leaveBalance.findUnique({
            where: {
              employeeId_leaveTypeId_year: {
                employeeId: request.employeeId,
                leaveTypeId: request.leaveTypeId,
                year,
              },
            },
          });

          if (balance) {
            await tx.leaveBalance.update({
              where: { id: balance.id },
              data: {
                pending: Math.max(0, balance.pending - request.days),
                used: balance.used + request.days,
              },
            });
          }
        }

        // 2. Synchronize Daily Attendance: mark approved days as ON_LEAVE
        const curr = new Date(request.startDate);
        const end = new Date(request.endDate);
        curr.setUTCHours(0, 0, 0, 0);
        end.setUTCHours(0, 0, 0, 0);

        while (curr <= end) {
          const dayOfWeek = curr.getUTCDay();
          // Skip Sundays from attendance marks
          if (dayOfWeek !== 0) {
            const attendanceDate = new Date(curr);

            const existingDaily = await tx.dailyAttendance.findUnique({
              where: {
                employeeId_date: {
                  employeeId: request.employeeId,
                  date: attendanceDate,
                },
              },
              include: { exceptions: true },
            });

            if (existingDaily) {
              await tx.dailyAttendance.update({
                where: { id: existingDaily.id },
                data: {
                  status: request.halfDay ? 'HALF_DAY' : 'ON_LEAVE',
                  totalMinutes: request.halfDay ? 240 : 480,
                },
              });

              // Resolve any pending unexcused exceptions for this day
              for (const ex of existingDaily.exceptions) {
                if (ex.status === 'PENDING') {
                  await tx.attendanceException.update({
                    where: { id: ex.id },
                    data: {
                      status: 'APPROVED',
                      resolvedBy: actorUser?.id || 'SYSTEM',
                      resolvedAt: new Date(),
                      notes: `Excused by approved leave (${request.leaveType.name})`,
                    },
                  });
                }
              }
            } else {
              await tx.dailyAttendance.create({
                data: {
                  organizationId,
                  employeeId: request.employeeId,
                  date: attendanceDate,
                  status: request.halfDay ? 'HALF_DAY' : 'ON_LEAVE',
                  totalMinutes: request.halfDay ? 240 : 480,
                },
              });
            }
          }
          curr.setUTCDate(curr.getUTCDate() + 1);
        }

        // 3. Update LeaveRequest to HR_APPROVED
        const updated = await tx.leaveRequest.update({
          where: { id: requestId },
          data: {
            status: 'HR_APPROVED',
            approvedById: actorUser?.id || null,
            approvedAt: new Date(),
          },
          include: { employee: true, leaveType: true },
        });

        // 4. Update linked ApprovalRequest to APPROVED
        const approvalReq = await tx.approvalRequest.findFirst({
          where: { organizationId, entityType: 'LEAVE_REQUEST', entityId: requestId },
        });
        if (approvalReq) {
          await tx.approvalRequest.update({
            where: { id: approvalReq.id },
            data: { status: 'APPROVED' },
          });
          await tx.approvalAction.create({
            data: {
              requestId: approvalReq.id,
              stepOrder: approvalReq.currentStep,
              actorId: actorUser?.id || 'SYSTEM',
              actorRole: actorRole || 'HR_ADMIN',
              action: 'APPROVE',
              comments: comments || 'Final HR clearance and statutory compliance verified.',
            },
          });
        }

        // 5. Notify Employee
        if (request.employee.userId) {
          await tx.notification.create({
            data: {
              organizationId,
              userId: request.employee.userId,
              title: `Leave Approved: ${request.leaveType.name}`,
              body: `Your leave request for ${request.days} day(s) from ${new Date(request.startDate).toISOString().split('T')[0]} to ${new Date(request.endDate).toISOString().split('T')[0]} has been approved.`,
              type: 'LEAVE_APPROVED',
            },
          }).catch((err) => this.logger.warn(`Notification error: ${err.message}`));
        }

        // 6. Audit Log
        await tx.auditLog.create({
          data: {
            organizationId,
            userId: actorUser?.id || null,
            entityType: 'LEAVE_REQUEST',
            entityId: requestId,
            action: 'APPROVE',
            changes: JSON.stringify({
              status: 'HR_APPROVED',
              approvedBy: actorUser?.id,
              level,
            }),
          },
        }).catch((err) => this.logger.warn(`AuditLog error: ${err.message}`));

        return updated;
      }

      return request;
    });
  }

  // =========================================================================
  // 5. LEAVE REJECTION ENGINE
  // =========================================================================

  async rejectLeave(
    organizationId: string,
    requestId: string,
    reason: string,
    actorUser?: any,
    actorRole?: string,
  ) {
    if (!reason || !reason.trim()) {
      throw new BadRequestException('A clear rejection reason must be provided');
    }

    const request = await this.prisma.leaveRequest.findFirst({
      where: { id: requestId, organizationId },
      include: { employee: true, leaveType: true },
    });

    if (!request) throw new NotFoundException('Leave request not found');
    if (request.status === 'REJECTED') return request;

    const year = new Date(request.startDate).getUTCFullYear();

    return this.prisma.$transaction(async (tx) => {
      // Restore Leave Balance
      if (request.leaveType.isPaid) {
        const balance = await tx.leaveBalance.findUnique({
          where: {
            employeeId_leaveTypeId_year: {
              employeeId: request.employeeId,
              leaveTypeId: request.leaveTypeId,
              year,
            },
          },
        });

        if (balance) {
          if (request.status === 'HR_APPROVED') {
            // Restore from used
            await tx.leaveBalance.update({
              where: { id: balance.id },
              data: { used: Math.max(0, balance.used - request.days) },
            });
          } else {
            // Restore from pending
            await tx.leaveBalance.update({
              where: { id: balance.id },
              data: { pending: Math.max(0, balance.pending - request.days) },
            });
          }
        }
      }

      // If was previously approved, reset DailyAttendance
      if (request.status === 'HR_APPROVED') {
        const curr = new Date(request.startDate);
        const end = new Date(request.endDate);
        curr.setUTCHours(0, 0, 0, 0);
        end.setUTCHours(0, 0, 0, 0);

        while (curr <= end) {
          await tx.dailyAttendance.deleteMany({
            where: {
              organizationId,
              employeeId: request.employeeId,
              date: new Date(curr),
              status: { in: ['ON_LEAVE', 'HALF_DAY'] },
            },
          });
          curr.setUTCDate(curr.getUTCDate() + 1);
        }
      }

      // Update LeaveRequest
      const updated = await tx.leaveRequest.update({
        where: { id: requestId },
        data: {
          status: 'REJECTED',
          rejectionReason: reason.trim(),
        },
        include: { employee: true, leaveType: true },
      });

      // Update linked ApprovalRequest
      const approvalReq = await tx.approvalRequest.findFirst({
        where: { organizationId, entityType: 'LEAVE_REQUEST', entityId: requestId },
      });
      if (approvalReq) {
        await tx.approvalRequest.update({
          where: { id: approvalReq.id },
          data: { status: 'REJECTED' },
        });
        await tx.approvalAction.create({
          data: {
            requestId: approvalReq.id,
            stepOrder: approvalReq.currentStep,
            actorId: actorUser?.id || 'SYSTEM',
            actorRole: actorRole || 'HR_ADMIN',
            action: 'REJECT',
            comments: reason.trim(),
          },
        });
      }

      // Notify Employee
      if (request.employee.userId) {
        await tx.notification.create({
          data: {
            organizationId,
            userId: request.employee.userId,
            title: `Leave Request Rejected: ${request.leaveType.name}`,
            body: `Your leave request for ${request.days} day(s) was rejected. Reason: ${reason.trim()}`,
            type: 'LEAVE_REJECTED',
          },
        }).catch((err) => this.logger.warn(`Notification error: ${err.message}`));
      }

      // Audit Log
      await tx.auditLog.create({
        data: {
          organizationId,
          userId: actorUser?.id || null,
          entityType: 'LEAVE_REQUEST',
          entityId: requestId,
          action: 'REJECT',
          changes: JSON.stringify({ reason: reason.trim(), actorRole }),
        },
      }).catch((err) => this.logger.warn(`AuditLog error: ${err.message}`));

      return updated;
    });
  }

  // =========================================================================
  // 6. LEAVE WITHDRAWAL / CANCELLATION ENGINE
  // =========================================================================

  async cancelLeave(
    organizationId: string,
    requestId: string,
    actorUser?: any,
    actorRole?: string,
    reason?: string,
  ) {
    const request = await this.prisma.leaveRequest.findFirst({
      where: { id: requestId, organizationId },
      include: { employee: true, leaveType: true },
    });

    if (!request) throw new NotFoundException('Leave request not found');

    if (request.status === 'CANCELLED') return request;
    if (request.status === 'REJECTED') {
      throw new BadRequestException('Cannot cancel an already rejected leave request');
    }

    // Workers can only cancel their own pending requests
    if (actorRole === 'EMPLOYEE' && request.status === 'HR_APPROVED') {
      throw new BadRequestException('Approved leaves cannot be self-cancelled. Please contact HR Administration.');
    }

    const year = new Date(request.startDate).getUTCFullYear();

    return this.prisma.$transaction(async (tx) => {
      // Restore Leave Balance
      if (request.leaveType.isPaid) {
        const balance = await tx.leaveBalance.findUnique({
          where: {
            employeeId_leaveTypeId_year: {
              employeeId: request.employeeId,
              leaveTypeId: request.leaveTypeId,
              year,
            },
          },
        });

        if (balance) {
          if (request.status === 'HR_APPROVED') {
            await tx.leaveBalance.update({
              where: { id: balance.id },
              data: { used: Math.max(0, balance.used - request.days) },
            });
          } else {
            await tx.leaveBalance.update({
              where: { id: balance.id },
              data: { pending: Math.max(0, balance.pending - request.days) },
            });
          }
        }
      }

      // Reset DailyAttendance if was approved
      if (request.status === 'HR_APPROVED') {
        const curr = new Date(request.startDate);
        const end = new Date(request.endDate);
        curr.setUTCHours(0, 0, 0, 0);
        end.setUTCHours(0, 0, 0, 0);

        while (curr <= end) {
          await tx.dailyAttendance.deleteMany({
            where: {
              organizationId,
              employeeId: request.employeeId,
              date: new Date(curr),
              status: { in: ['ON_LEAVE', 'HALF_DAY'] },
            },
          });
          curr.setUTCDate(curr.getUTCDate() + 1);
        }
      }

      // Update LeaveRequest
      const updated = await tx.leaveRequest.update({
        where: { id: requestId },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
          rejectionReason: reason || 'Withdrawn by applicant',
        },
        include: { employee: true, leaveType: true },
      });

      // Update linked ApprovalRequest
      const approvalReq = await tx.approvalRequest.findFirst({
        where: { organizationId, entityType: 'LEAVE_REQUEST', entityId: requestId },
      });
      if (approvalReq) {
        await tx.approvalRequest.update({
          where: { id: approvalReq.id },
          data: { status: 'CANCELLED' },
        });
      }

      return updated;
    });
  }

  // =========================================================================
  // 7. LEAVE BALANCES & STATUTORY ALLOCATIONS
  // =========================================================================

  async getBalance(organizationId: string, employeeId: string, year?: number) {
    const employee = await this.prisma.employee.findFirst({
      where: { id: employeeId, organizationId },
    });
    if (!employee) throw new NotFoundException('Employee not found');

    const targetYear = year || new Date().getUTCFullYear();

    // Auto-initialize any missing leave types for this employee
    const leaveTypes = await this.prisma.leaveType.findMany({ where: { organizationId } });
    for (const lt of leaveTypes) {
      const exists = await this.prisma.leaveBalance.findUnique({
        where: {
          employeeId_leaveTypeId_year: {
            employeeId,
            leaveTypeId: lt.id,
            year: targetYear,
          },
        },
      });

      if (!exists) {
        await this.prisma.leaveBalance.create({
          data: {
            organizationId,
            employeeId,
            leaveTypeId: lt.id,
            year: targetYear,
            allocated: lt.annualAllocation,
            used: 0,
            pending: 0,
            carriedForward: 0,
          },
        });
      }
    }

    const balances = await this.prisma.leaveBalance.findMany({
      where: {
        organizationId,
        employeeId,
        year: targetYear,
      },
      include: { leaveType: true },
      orderBy: { leaveType: { name: 'asc' } },
    });

    return balances.map((b) => ({
      ...b,
      available: Math.max(0, b.allocated + b.carriedForward - (b.used + b.pending)),
    }));
  }

  async getAllBalances(organizationId: string, year?: number, search?: string) {
    const targetYear = year || new Date().getUTCFullYear();

    const employeeWhere: any = { organizationId, status: 'ACTIVE' };
    if (search) {
      employeeWhere.OR = [
        { firstName: { contains: search } },
        { lastName: { contains: search } },
        { code: { contains: search } },
      ];
    }

    const employees = await this.prisma.employee.findMany({
      where: employeeWhere,
      include: {
        trade: true,
        contractor: true,
        leaveBalances: {
          where: { year: targetYear },
          include: { leaveType: true },
        },
      },
      orderBy: { code: 'asc' },
    });

    return employees.map((emp) => ({
      employeeId: emp.id,
      code: emp.code,
      name: `${emp.firstName} ${emp.lastName}`,
      trade: emp.trade?.name || 'General Construction',
      employmentType: emp.employmentType,
      balances: emp.leaveBalances.map((b) => ({
        ...b,
        available: Math.max(0, b.allocated + b.carriedForward - (b.used + b.pending)),
      })),
    }));
  }

  async adjustBalance(
    organizationId: string,
    balanceId: string,
    data: { allocatedChange?: number; carriedForwardChange?: number; reason: string },
    actorUser?: any,
  ) {
    if (!data.reason || !data.reason.trim()) {
      throw new BadRequestException('A reason for balance adjustment is required');
    }

    const balance = await this.prisma.leaveBalance.findFirst({
      where: { id: balanceId, organizationId },
      include: { employee: true, leaveType: true },
    });
    if (!balance) throw new NotFoundException('Leave balance record not found');

    const newAllocated = data.allocatedChange !== undefined ? balance.allocated + data.allocatedChange : balance.allocated;
    const newCarried = data.carriedForwardChange !== undefined ? balance.carriedForward + data.carriedForwardChange : balance.carriedForward;

    const updated = await this.prisma.leaveBalance.update({
      where: { id: balanceId },
      data: {
        allocated: Math.max(0, newAllocated),
        carriedForward: Math.max(0, newCarried),
      },
      include: { leaveType: true, employee: true },
    });

    await this.prisma.auditLog.create({
      data: {
        organizationId,
        userId: actorUser?.id || null,
        entityType: 'LEAVE_BALANCE',
        entityId: balanceId,
        action: 'UPDATE',
        changes: JSON.stringify({
          employee: `${balance.employee.firstName} ${balance.employee.lastName}`,
          leaveType: balance.leaveType.name,
          previousAllocated: balance.allocated,
          newAllocated,
          reason: data.reason.trim(),
        }),
      },
    }).catch((err) => this.logger.warn(`AuditLog error: ${err.message}`));

    return {
      ...updated,
      available: Math.max(0, updated.allocated + updated.carriedForward - (updated.used + updated.pending)),
    };
  }

  async initializeBalances(organizationId: string, employeeId: string, year: number) {
    const employee = await this.prisma.employee.findFirst({
      where: { id: employeeId, organizationId },
    });
    if (!employee) throw new NotFoundException('Employee not found');

    const leaveTypes = await this.prisma.leaveType.findMany({ where: { organizationId } });
    const balances = [];

    for (const lt of leaveTypes) {
      let carriedForward = 0;
      if (lt.carryForward) {
        const prev = await this.prisma.leaveBalance.findUnique({
          where: {
            employeeId_leaveTypeId_year: {
              employeeId,
              leaveTypeId: lt.id,
              year: year - 1,
            },
          },
        });
        if (prev) {
          const unused = Math.max(0, prev.allocated + prev.carriedForward - prev.used);
          carriedForward = lt.maxCarryForward > 0 ? Math.min(unused, lt.maxCarryForward) : unused;
        }
      }

      const balance = await this.prisma.leaveBalance.upsert({
        where: {
          employeeId_leaveTypeId_year: {
            employeeId,
            leaveTypeId: lt.id,
            year,
          },
        },
        update: {
          allocated: lt.annualAllocation,
          ...(carriedForward > 0 ? { carriedForward } : {}),
        },
        create: {
          organizationId,
          employeeId,
          leaveTypeId: lt.id,
          year,
          allocated: lt.annualAllocation,
          used: 0,
          pending: 0,
          carriedForward,
        },
        include: { leaveType: true },
      });

      balances.push({
        ...balance,
        available: Math.max(0, balance.allocated + balance.carriedForward - (balance.used + balance.pending)),
      });
    }

    return balances;
  }

  async bulkInitializeBalances(organizationId: string, year: number) {
    const activeEmployees = await this.prisma.employee.findMany({
      where: { organizationId, status: 'ACTIVE' },
    });

    const results = [];
    for (const emp of activeEmployees) {
      const balances = await this.initializeBalances(organizationId, emp.id, year);
      results.push({
        employeeId: emp.id,
        employeeCode: emp.code,
        employeeName: `${emp.firstName} ${emp.lastName}`,
        balances,
      });
    }

    return {
      year,
      totalEmployees: activeEmployees.length,
      results,
    };
  }

  // =========================================================================
  // 8. EXECUTIVE LEAVE SUMMARY & ANALYTICS
  // =========================================================================

  async getSummary(organizationId: string) {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const [allActiveRequests, types] = await Promise.all([
      this.prisma.leaveRequest.findMany({
        where: { organizationId },
        include: { leaveType: true, employee: { include: { trade: true } } },
      }),
      this.prisma.leaveType.findMany({ where: { organizationId } }),
    ]);

    // Today on leave: approved requests that encompass today
    const todayOnLeaveRequests = allActiveRequests.filter((r) => {
      if (r.status !== 'HR_APPROVED') return false;
      const start = new Date(r.startDate);
      const end = new Date(r.endDate);
      start.setUTCHours(0, 0, 0, 0);
      end.setUTCHours(0, 0, 0, 0);
      return today >= start && today <= end;
    });

    const pendingSupervisor = allActiveRequests.filter((r) => r.status === 'PENDING').length;
    const pendingHr = allActiveRequests.filter((r) => r.status === 'SUPERVISOR_APPROVED').length;

    const firstOfMonth = new Date(today.getUTCFullYear(), today.getUTCMonth(), 1);
    const approvedThisMonth = allActiveRequests.filter((r) => {
      return r.status === 'HR_APPROVED' && new Date(r.updatedAt) >= firstOfMonth;
    }).length;

    const rejectedThisMonth = allActiveRequests.filter((r) => {
      return r.status === 'REJECTED' && new Date(r.updatedAt) >= firstOfMonth;
    }).length;

    // Breakdown by type
    const byType = types.map((t) => ({
      id: t.id,
      name: t.name,
      code: t.code || t.name.substring(0, 2),
      isPaid: t.isPaid,
      totalRequests: allActiveRequests.filter((r) => r.leaveTypeId === t.id).length,
      approvedRequests: allActiveRequests.filter((r) => r.leaveTypeId === t.id && r.status === 'HR_APPROVED').length,
    }));

    return {
      todayOnLeaveCount: todayOnLeaveRequests.length,
      todayOnLeaveWorkers: todayOnLeaveRequests.map((r) => ({
        employeeId: r.employee.id,
        name: `${r.employee.firstName} ${r.employee.lastName}`,
        code: r.employee.code,
        trade: r.employee.trade?.name || 'General Construction',
        leaveType: r.leaveType.name,
        halfDay: r.halfDay,
      })),
      pendingSupervisorCount: pendingSupervisor,
      pendingHrCount: pendingHr,
      approvedThisMonthCount: approvedThisMonth,
      rejectedThisMonthCount: rejectedThisMonth,
      totalActiveLeaveTypes: types.length,
      byType,
    };
  }
}
