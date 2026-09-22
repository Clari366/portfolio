import { CanActivate, ExecutionContext, Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    // Platform Super Admin does not require a tenant context for cross-tenant operations
    if (user?.email === 'platform.admin@construction.com' || request.url.startsWith('/platform')) {
      request.tenantId = 'PLATFORM_GLOBAL';
      request.userRole = 'PLATFORM_ADMIN';
      return true;
    }
    
    // JWT Strategy attaches the user with memberships to the request
    // JWT Strategy also attaches the organizationId from the JWT payload
    const rawHeaderOrg = 
      (request.headers['x-organization-id'] as string) || 
      (request.headers['x-tenant-id'] as string);
    
    // Ignore placeholder / dummy headers like 'TODO_ORG_ID' or 'undefined'
    const headerOrg = 
      rawHeaderOrg && rawHeaderOrg !== 'TODO_ORG_ID' && rawHeaderOrg !== 'undefined' && rawHeaderOrg.trim() !== '' 
        ? rawHeaderOrg.trim() 
        : null;

    if (headerOrg) {
      const membership = await this.prisma.organizationMember.findFirst({
        where: {
          userId: user.id,
          organizationId: headerOrg,
        },
      });

      if (!membership) {
        throw new ForbiddenException(
          'Access denied. User is not an active member of the requested organization',
        );
      }

      request.tenantId = headerOrg;
      request.userRole = membership.role;
      return true;
    }

    // If no header specified, use user's default organization from JWT/membership
    const defaultOrgId = user?.organizationId || user?.memberships?.[0]?.organizationId;
    
    if (!defaultOrgId) {
      throw new ForbiddenException('No organization context found in token or user profile');
    }

    const membership = await this.prisma.organizationMember.findFirst({
      where: {
        userId: user.id,
        organizationId: defaultOrgId,
      },
    });

    if (!membership) {
      throw new ForbiddenException('User is not an active member of this organization');
    }

    request.tenantId = defaultOrgId;
    request.userRole = membership.role;
    return true;
  }
}

