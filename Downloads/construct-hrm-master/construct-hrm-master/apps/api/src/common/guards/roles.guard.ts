import { CanActivate, ExecutionContext, Injectable, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ROLES_KEY, ALLOW_ANY_ROLE_KEY } from '../decorators/roles.decorator.js';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const tenantId = request.tenantId;

    if (!user) {
      throw new ForbiddenException('Missing user authentication');
    }

    // 1. Check if endpoint explicitly allows any authenticated tenant role
    const allowAnyRole = this.reflector.getAllAndOverride<boolean>(ALLOW_ANY_ROLE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // 2. Extract required roles (Handler level takes precedence over Controller class level)
    let requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // Platform Super Admin handling
    if (user.email === 'platform.admin@construction.com') {
      request.userRole = 'PLATFORM_ADMIN';
      return true;
    }

    // Tenant context requirement for all non-Platform Admin requests
    if (!tenantId || tenantId === 'PLATFORM_GLOBAL') {
      if (requiredRoles && requiredRoles.includes('PLATFORM_ADMIN')) {
        throw new ForbiddenException('Access denied. Platform Admin required.');
      }
      throw new ForbiddenException('Missing tenant context');
    }

    // Find user membership in this organization
    const membership = await this.prisma.organizationMember.findFirst({
      where: {
        userId: user.id,
        organizationId: tenantId,
      },
    });

    if (!membership) {
      throw new ForbiddenException('User is not an active member of this organization');
    }

    const currentRole = membership.role;
    request.userRole = currentRole;

    if (allowAnyRole) {
      return true;
    }

    // If no roles specified, enforce default administrative protection
    if (!requiredRoles || requiredRoles.length === 0) {
      requiredRoles = ['OWNER', 'HR_ADMIN'];
    }

    // Organization Owner has full authority across all tenant resources
    if (currentRole === 'OWNER') {
      return true;
    }

    // Canonical 9-Role Capabilities & Hierarchy Mapping
    const ROLE_CAPABILITIES: Record<string, string[]> = {
      PLATFORM_ADMIN: ['PLATFORM_ADMIN'],
      OWNER: ['*'],
      HR_ADMIN: ['HR_ADMIN', 'HR_MANAGER', 'PAYROLL_ADMIN', 'FINANCE', 'SUPERVISOR', 'EMPLOYEE', 'WORKER'],
      HR_MANAGER: ['HR_MANAGER', 'SUPERVISOR', 'EMPLOYEE', 'WORKER'],
      PROJECT_MANAGER: ['PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR', 'EMPLOYEE', 'WORKER'],
      SITE_MANAGER: ['SITE_MANAGER', 'SUPERVISOR', 'EMPLOYEE', 'WORKER'],
      SUPERVISOR: ['SUPERVISOR', 'EMPLOYEE', 'WORKER'],
      CONTRACTOR: ['CONTRACTOR'],
      EMPLOYEE: ['EMPLOYEE', 'WORKER'],
    };

    const userCaps = ROLE_CAPABILITIES[currentRole] || [currentRole];
    const hasRole = requiredRoles.some((reqRole) => userCaps.includes(reqRole) || reqRole === currentRole);

    if (!hasRole) {
      throw new ForbiddenException(
        `Access denied. Required role: ${requiredRoles.join(' or ')}. Your role: ${currentRole}`
      );
    }

    return true;
  }
}
