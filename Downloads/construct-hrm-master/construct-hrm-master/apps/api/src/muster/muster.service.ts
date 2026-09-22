import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface CreateMusterDto {
  projectId: string;
  siteId: string;
  date: string | Date;
  supervisorId?: string;
  totalPresent?: number;
  totalAbsent?: number;
  totalOvertime?: number;
}

export interface MusterFilters {
  projectId?: string;
  siteId?: string;
  startDate?: string | Date;
  endDate?: string | Date;
  status?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class MusterService {
  private readonly logger = new Logger(MusterService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Creates a DailyMuster record.
   * Auto-populates totalPresent, totalAbsent, and totalOvertime by querying DailyAttendance
   * for the specified site and date.
   */
  async create(organizationId: string, userId: string, data: CreateMusterDto) {
    if (!data.projectId) {
      throw new BadRequestException('projectId is required');
    }
    if (!data.siteId) {
      throw new BadRequestException('siteId is required');
    }

    // 1. Verify Project belongs to organization
    const project = await this.prisma.project.findFirst({
      where: { id: data.projectId, organizationId },
    });
    if (!project) {
      throw new NotFoundException(`Project with ID ${data.projectId} not found in this organization`);
    }

    // 2. Verify Site belongs to project
    const site = await this.prisma.site.findFirst({
      where: { id: data.siteId, projectId: data.projectId },
    });
    if (!site) {
      throw new NotFoundException(`Site with ID ${data.siteId} not found in project ${project.name}`);
    }

    // 3. Normalize Date range for the day
    const targetDate = data.date ? new Date(data.date) : new Date();
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    // 4. Check if a muster already exists for this site and date
    const existingMuster = await this.prisma.dailyMuster.findFirst({
      where: {
        organizationId,
        siteId: data.siteId,
        date: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
    });
    if (existingMuster) {
      const dateStr = startOfDay.toISOString().split('T')[0];
      throw new BadRequestException(
        `A daily muster already exists for site "${site.name}" on ${dateStr} (ID: ${existingMuster.id})`,
      );
    }

    // 5. Query candidate employees for this site on this date:
    // a. Employees who have time punches at this site on this date
    const sitePunches = await this.prisma.timePunch.findMany({
      where: {
        organizationId,
        siteId: data.siteId,
        punchTime: { gte: startOfDay, lte: endOfDay },
      },
      select: { employeeId: true },
    });

    // b. Employees who have active work assignments at this site
    const siteAssignments = await this.prisma.workAssignment.findMany({
      where: {
        organizationId,
        siteId: data.siteId,
        effectiveFrom: { lte: endOfDay },
        OR: [{ effectiveTo: null }, { effectiveTo: { gte: startOfDay } }],
      },
      select: { employeeId: true },
    });

    // c. Fallback to project employees if no specific site punches or assignments
    const projectEmployees = await this.prisma.projectEmployee.findMany({
      where: { projectId: data.projectId },
      select: { employeeId: true },
    });

    const candidateEmployeeIds = new Set<string>();
    sitePunches.forEach((p) => candidateEmployeeIds.add(p.employeeId));
    siteAssignments.forEach((a) => candidateEmployeeIds.add(a.employeeId));

    if (candidateEmployeeIds.size === 0) {
      projectEmployees.forEach((pe) => candidateEmployeeIds.add(pe.employeeId));
    }

    // 6. Query DailyAttendance for these employees on that date
    const attendanceWhere: any = {
      organizationId,
      date: { gte: startOfDay, lte: endOfDay },
    };

    if (candidateEmployeeIds.size > 0) {
      attendanceWhere.employeeId = { in: Array.from(candidateEmployeeIds) };
    }

    const attendances = await this.prisma.dailyAttendance.findMany({
      where: attendanceWhere,
      include: {
        exceptions: true,
      },
    });

    // 7. Auto-calculate metrics from DailyAttendance records
    let calculatedPresent = 0;
    let calculatedAbsent = 0;
    let calculatedOvertimeMinutes = 0;
    const presentStatuses = new Set(['PRESENT', 'LATE', 'HALF_DAY', 'OVERTIME']);
    const recordedEmployeeIds = new Set<string>();

    for (const att of attendances) {
      recordedEmployeeIds.add(att.employeeId);

      if (presentStatuses.has(att.status)) {
        calculatedPresent++;
      } else if (att.status === 'ABSENT') {
        calculatedAbsent++;
      }

      // Overtime calculation
      const otExceptions =
        att.exceptions?.filter(
          (e) => e.type === 'OVERTIME' && e.status !== 'REJECTED',
        ) || [];

      if (otExceptions.length > 0) {
        const otMin = otExceptions.reduce((sum, e) => sum + (e.minutes || 0), 0);
        calculatedOvertimeMinutes += otMin;
      } else if (att.status === 'OVERTIME' || (att.totalMinutes && att.totalMinutes > 480)) {
        calculatedOvertimeMinutes += Math.max(0, (att.totalMinutes || 0) - 480);
      }
    }

    // Employees assigned to the site with no attendance record are considered absent
    for (const empId of candidateEmployeeIds) {
      if (!recordedEmployeeIds.has(empId)) {
        calculatedAbsent++;
      }
    }

    const calculatedOvertimeHours =
      Math.round((calculatedOvertimeMinutes / 60) * 100) / 100;

    // Use explicit values if supplied in the request body, otherwise use auto-calculated numbers
    const totalPresent =
      data.totalPresent !== undefined ? Number(data.totalPresent) : calculatedPresent;
    const totalAbsent =
      data.totalAbsent !== undefined ? Number(data.totalAbsent) : calculatedAbsent;
    const totalOvertime =
      data.totalOvertime !== undefined
        ? Number(data.totalOvertime)
        : calculatedOvertimeHours;

    return await this.prisma.dailyMuster.create({
      data: {
        organizationId,
        projectId: data.projectId,
        siteId: data.siteId,
        date: startOfDay,
        supervisorId: data.supervisorId || userId || null,
        totalPresent,
        totalAbsent,
        totalOvertime,
        status: 'DRAFT',
      },
      include: {
        project: true,
        site: true,
      },
    });
  }

  /**
   * Lists daily musters with filtering by projectId, siteId, date range, and status.
   */
  async findAll(organizationId: string, filters?: MusterFilters) {
    const page = Math.max(1, Number(filters?.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filters?.limit) || 20));
    const skip = (page - 1) * limit;

    const where: any = {
      organizationId,
    };

    if (filters?.projectId) {
      where.projectId = filters.projectId;
    }

    if (filters?.siteId) {
      where.siteId = filters.siteId;
    }

    if (filters?.status) {
      where.status = filters.status.toUpperCase();
    }

    if (filters?.startDate || filters?.endDate) {
      where.date = {};
      if (filters.startDate) {
        where.date.gte = new Date(filters.startDate);
      }
      if (filters.endDate) {
        const end = new Date(filters.endDate);
        if (typeof filters.endDate === 'string' && filters.endDate.length <= 10) {
          end.setHours(23, 59, 59, 999);
        }
        where.date.lte = end;
      }
    }

    const [total, items] = await Promise.all([
      this.prisma.dailyMuster.count({ where }),
      this.prisma.dailyMuster.findMany({
        where,
        include: {
          project: {
            select: { id: true, name: true, code: true },
          },
          site: {
            select: { id: true, name: true, address: true },
          },
        },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
    ]);

    // Enhance records with supervisor and approver user info
    const userIds = new Set<string>();
    items.forEach((m) => {
      if (m.supervisorId) userIds.add(m.supervisorId);
      if (m.approvedBy) userIds.add(m.approvedBy);
    });

    let userMap = new Map<string, { id: string; email: string; firstName: string; lastName: string }>();
    if (userIds.size > 0) {
      const users = await this.prisma.user.findMany({
        where: { id: { in: Array.from(userIds) } },
        select: { id: true, email: true, firstName: true, lastName: true },
      });
      userMap = new Map(users.map((u) => [u.id, u]));
    }

    const data = items.map((m) => ({
      ...m,
      supervisor: m.supervisorId ? userMap.get(m.supervisorId) || null : null,
      approver: m.approvedBy ? userMap.get(m.approvedBy) || null : null,
    }));

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Retrieves a single daily muster by ID, enriched with details and attendance breakdown.
   */
  async findOne(organizationId: string, id: string) {
    const muster = await this.prisma.dailyMuster.findFirst({
      where: { id, organizationId },
      include: {
        project: true,
        site: true,
      },
    });

    if (!muster) {
      throw new NotFoundException(`Daily muster with ID "${id}" not found`);
    }

    // Fetch user details
    const userIds = [muster.supervisorId, muster.approvedBy].filter(
      (uid): uid is string => Boolean(uid),
    );
    let userMap = new Map<string, { id: string; email: string; firstName: string; lastName: string }>();
    if (userIds.length > 0) {
      const users = await this.prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, email: true, firstName: true, lastName: true },
      });
      userMap = new Map(users.map((u) => [u.id, u]));
    }

    // Query site attendance records for that day
    const startOfDay = new Date(muster.date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(muster.date);
    endOfDay.setHours(23, 59, 59, 999);

    const attendances = await this.prisma.dailyAttendance.findMany({
      where: {
        organizationId,
        date: { gte: startOfDay, lte: endOfDay },
      },
      include: {
        employee: {
          select: {
            id: true,
            code: true,
            firstName: true,
            lastName: true,
            employmentType: true,
            trade: { select: { id: true, name: true } },
          },
        },
        exceptions: true,
      },
    });

    return {
      ...muster,
      supervisor: muster.supervisorId ? userMap.get(muster.supervisorId) || null : null,
      approver: muster.approvedBy ? userMap.get(muster.approvedBy) || null : null,
      attendances,
    };
  }

  /**
   * Supervisor submits daily muster: DRAFT → SUBMITTED.
   */
  async submit(organizationId: string, id: string, userId?: string) {
    const muster = await this.prisma.dailyMuster.findFirst({
      where: { id, organizationId },
    });

    if (!muster) {
      throw new NotFoundException(`Daily muster with ID "${id}" not found`);
    }

    if (muster.status !== 'DRAFT') {
      throw new BadRequestException(
        `Cannot submit daily muster. Current status is "${muster.status}", but only "DRAFT" musters can be submitted.`,
      );
    }

    return await this.prisma.dailyMuster.update({
      where: { id },
      data: {
        status: 'SUBMITTED',
        supervisorId: muster.supervisorId || userId || null,
      },
      include: {
        project: true,
        site: true,
      },
    });
  }

  /**
   * Manager approves daily muster: SUBMITTED → APPROVED.
   */
  async approve(organizationId: string, id: string, approverUserId: string) {
    const muster = await this.prisma.dailyMuster.findFirst({
      where: { id, organizationId },
    });

    if (!muster) {
      throw new NotFoundException(`Daily muster with ID "${id}" not found`);
    }

    if (muster.status === 'APPROVED') {
      throw new BadRequestException('Daily muster is already approved');
    }

    if (muster.status !== 'SUBMITTED') {
      throw new BadRequestException(
        `Cannot approve daily muster. Current status is "${muster.status}", but only "SUBMITTED" musters can be approved.`,
      );
    }

    return await this.prisma.dailyMuster.update({
      where: { id },
      data: {
        status: 'APPROVED',
        approvedBy: approverUserId,
        approvedAt: new Date(),
      },
      include: {
        project: true,
        site: true,
      },
    });
  }
}
