import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface AuditLogFilters {
  entityType?: string;
  entityId?: string;
  action?: string;
  userId?: string;
  startDate?: string | Date;
  endDate?: string | Date;
  page?: number;
  limit?: number;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Creates an audit log record.
   */
  async log(
    orgId: string,
    userId: string | null | undefined,
    entityType: string,
    entityId: string,
    action: string,
    changes: any,
    ipAddress?: string | null,
    userAgent?: string | null,
  ) {
    try {
      if (!orgId) {
        this.logger.warn('AuditLog creation skipped: missing organizationId');
        return null;
      }

      let changesStr: string;
      if (typeof changes === 'string') {
        changesStr = changes;
      } else {
        try {
          changesStr = JSON.stringify(changes ?? {});
        } catch {
          changesStr = String(changes);
        }
      }

      return await this.prisma.auditLog.create({
        data: {
          organizationId: orgId,
          userId: userId || null,
          entityType: entityType || 'GENERAL',
          entityId: String(entityId || 'GENERAL'),
          action: (action || 'UNKNOWN').toUpperCase(),
          changes: changesStr,
          ipAddress: ipAddress || null,
          userAgent: userAgent || null,
        },
      });
    } catch (error) {
      this.logger.error(
        `Failed to create audit log: ${error instanceof Error ? error.message : error}`,
        error instanceof Error ? error.stack : undefined,
      );
      return null;
    }
  }

  /**
   * Queries audit logs for an organization with filtering and pagination.
   */
  async findAll(orgId: string, filters?: AuditLogFilters) {
    const page = Math.max(1, Number(filters?.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filters?.limit) || 20));
    const skip = (page - 1) * limit;

    const where: any = {
      organizationId: orgId,
    };

    if (filters?.entityType) {
      where.entityType = {
        contains: filters.entityType,
      };
    }

    if (filters?.entityId) {
      where.entityId = filters.entityId;
    }

    if (filters?.action) {
      where.action = filters.action.toUpperCase();
    }

    if (filters?.userId) {
      where.userId = filters.userId;
    }

    if (filters?.startDate || filters?.endDate) {
      where.createdAt = {};
      if (filters.startDate) {
        where.createdAt.gte = new Date(filters.startDate);
      }
      if (filters.endDate) {
        const end = new Date(filters.endDate);
        if (typeof filters.endDate === 'string' && filters.endDate.length <= 10) {
          end.setHours(23, 59, 59, 999);
        }
        where.createdAt.lte = end;
      }
    }

    const [total, items] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    // Enhance logs with user details if available
    const userIds = Array.from(
      new Set(items.map((i) => i.userId).filter((id): id is string => Boolean(id))),
    );

    let userMap = new Map<string, { id: string; email: string; firstName: string; lastName: string }>();
    if (userIds.length > 0) {
      const users = await this.prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, email: true, firstName: true, lastName: true },
      });
      userMap = new Map(users.map((u) => [u.id, u]));
    }

    const data = items.map((item) => {
      let parsedChanges: any = item.changes;
      try {
        parsedChanges = JSON.parse(item.changes);
      } catch {
        // Leave as string if not JSON
      }

      return {
        ...item,
        parsedChanges,
        user: item.userId ? userMap.get(item.userId) || null : null,
      };
    });

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }
}
