import { Controller, Get, Post, Body, Query, UseGuards } from '@nestjs/common';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { PlanningService } from './planning.service.js';
import { AuthGuard } from '@nestjs/passport';

@Controller('planning')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
@Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER')
export class PlanningController {
  constructor(private readonly planningService: PlanningService) {}

  @Get('requirements')
  getRequirements(
    @CurrentTenant() orgId: string,
    @Query('projectId') projectId?: string
  ) {
    return this.planningService.getRequirements(orgId, projectId);
  }

  @Post('requirements')
  createRequirement(
    @CurrentTenant() orgId: string,
    @Body() data: any
  ) {
    return this.planningService.createRequirement(orgId, data);
  }

  @Get('forecast')
  getForecast(@CurrentTenant() orgId: string) {
    return this.planningService.getForecast(orgId);
  }
}
