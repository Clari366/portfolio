import { Controller, Get, Patch, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { ExceptionsService } from './exceptions.service.js';
import { AuthGuard } from '@nestjs/passport';

@Controller('exceptions')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
export class ExceptionsController {
  constructor(private readonly exceptionsService: ExceptionsService) {}

  @Get()
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR')
  findAll(
    @CurrentTenant() orgId: string,
    @Query('status') status?: string
  ) {
    return this.exceptionsService.findAll(orgId, status);
  }

  @Patch(':id/resolve')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR')
  resolveException(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body() resolveData: { status: string, notes?: string },
    @Req() req: any
  ) {
    const userId = req.user?.id || req.user?.sub || 'unknown';
    return this.exceptionsService.resolveException(orgId, id, resolveData, userId);
  }
}
