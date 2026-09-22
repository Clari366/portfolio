import { Controller, Get, Post, Body, Query, UseGuards } from '@nestjs/common';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles, AllowAnyRole } from '../common/decorators/roles.decorator.js';
import { ShiftsService } from './shifts.service.js';
import { AuthGuard } from '@nestjs/passport';

@Controller('shifts')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
export class ShiftsController {
  constructor(private readonly shiftsService: ShiftsService) {}

  @Get('templates')
  @AllowAnyRole()
  findAllTemplates(@CurrentTenant() orgId: string) {
    return this.shiftsService.findAllTemplates(orgId);
  }

  @Post('templates')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER')
  createTemplate(@CurrentTenant() orgId: string, @Body() data: any) {
    return this.shiftsService.createTemplate(orgId, data);
  }

  @Get('rosters')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR')
  getRosters(
    @CurrentTenant() orgId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string
  ) {
    return this.shiftsService.getRosters(orgId, startDate, endDate);
  }

  @Post('rosters')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR')
  createRoster(@CurrentTenant() orgId: string, @Body() data: any) {
    return this.shiftsService.createRoster(orgId, data);
  }
}
