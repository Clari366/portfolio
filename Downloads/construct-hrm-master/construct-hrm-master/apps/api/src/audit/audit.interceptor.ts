import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AuditService } from './audit.service.js';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(private readonly auditService: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): any {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest();
    const method = request.method?.toUpperCase();

    let action: string | null = null;
    if (method === 'POST') {
      action = 'CREATE';
    } else if (method === 'PATCH' || method === 'PUT') {
      action = 'UPDATE';
    } else if (method === 'DELETE') {
      action = 'DELETE';
    } else {
      return next.handle();
    }

    const originalUrl = request.originalUrl || request.url || '';
    if (originalUrl.includes('/audit-logs') || originalUrl.includes('/auth/login')) {
      return next.handle();
    }

    return (next.handle() as any).pipe(
      tap({
        next: async (responseBody) => {
          try {
            const orgId =
              request.tenantId ||
              request.headers['x-organization-id'] ||
              request.headers['x-tenant-id'] ||
              request.user?.organizationId ||
              request.user?.memberships?.[0]?.organizationId;

            if (!orgId) {
              return;
            }

            const userId = request.user?.id || request.user?.sub || null;
            const ipAddress =
              (request.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
              request.socket?.remoteAddress ||
              request.ip ||
              null;
            const userAgent = (request.headers['user-agent'] as string) || null;

            const entityType = this.extractEntityType(originalUrl);
            const entityId = this.extractEntityId(request, responseBody);
            const changes = this.extractChanges(request, action);

            await this.auditService.log(
              orgId,
              userId,
              entityType,
              entityId,
              action!,
              changes,
              ipAddress,
              userAgent,
            );
          } catch (err) {
            this.logger.error(
              `AuditInterceptor failed to record log: ${err instanceof Error ? err.message : err}`,
            );
          }
        },
      }),
    );
  }

  private extractEntityType(url: string): string {
    const cleanUrl = url.split('?')[0];
    const segments = cleanUrl.split('/').filter((s) => s.length > 0);

    // Skip 'api' prefix if present
    const contentSegments = segments[0]?.toLowerCase() === 'api' ? segments.slice(1) : segments;

    if (contentSegments.length === 0) {
      return 'GENERAL';
    }

    const resource = contentSegments[0].toLowerCase();
    const mapping: Record<string, string> = {
      musters: 'DAILY_MUSTER',
      employees: 'EMPLOYEE',
      projects: 'PROJECT',
      sites: 'SITE',
      contractors: 'CONTRACTOR',
      trades: 'TRADE',
      shifts: 'SHIFT',
      attendance: 'ATTENDANCE',
      exceptions: 'ATTENDANCE_EXCEPTION',
      leave: 'LEAVE_REQUEST',
      payroll: 'PAYROLL_RUN',
      documents: 'DOCUMENT',
      compliance: 'COMPLIANCE',
      organizations: 'ORGANIZATION',
    };

    if (mapping[resource]) {
      return mapping[resource];
    }

    // Default: convert plural to singular and uppercase
    return resource.replace(/s$/, '').toUpperCase();
  }

  private extractEntityId(request: any, responseBody: any): string {
    if (request.params?.id) {
      return String(request.params.id);
    }

    if (responseBody?.id) {
      return String(responseBody.id);
    }

    if (responseBody?.data?.id) {
      return String(responseBody.data.id);
    }

    // Check if ID is present in URL segments
    const segments = (request.originalUrl || request.url || '')
      .split('?')[0]
      .split('/')
      .filter((s: string) => s.length > 0);

    for (let i = segments.length - 1; i >= 0; i--) {
      const seg = segments[i];
      // Check for UUID or numeric ID format
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(seg) || /^\d+$/.test(seg)) {
        return seg;
      }
    }

    return 'N/A';
  }

  private extractChanges(request: any, action: string | null): any {
    if (action === 'DELETE') {
      return {
        action: 'DELETE',
        params: request.params,
        query: request.query,
      };
    }

    return this.sanitizePayload(request.body);
  }

  private sanitizePayload(data: any): any {
    if (!data || typeof data !== 'object') {
      return data;
    }

    if (Array.isArray(data)) {
      return data.map((item) => this.sanitizePayload(item));
    }

    const sanitized: Record<string, any> = {};
    const sensitiveFields = [
      'password',
      'passwordhash',
      'secret',
      'token',
      'refreshtoken',
      'authorization',
      'access_token',
      'id_token',
    ];

    for (const [key, value] of Object.entries(data)) {
      if (sensitiveFields.some((f) => key.toLowerCase().includes(f))) {
        sanitized[key] = '[REDACTED]';
      } else if (value && typeof value === 'object') {
        sanitized[key] = this.sanitizePayload(value);
      } else {
        sanitized[key] = value;
      }
    }

    return sanitized;
  }
}
