import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import {
  PlatformService,
  CreateTenantDto,
  CreateTenantUserDto,
  UpdateTenantUserDto,
} from './platform.service.js';

@Controller('platform')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles('PLATFORM_ADMIN')
export class PlatformController {
  constructor(private readonly platformService: PlatformService) {}

  @Get('dashboard-overview')
  getDashboardOverview() {
    return this.platformService.getDashboardOverview();
  }

  @Get('stats')
  getStats() {
    return this.platformService.getStats();
  }

  @Get('tenants')
  getTenants() {
    return this.platformService.getTenants();
  }

  @Post('tenants')
  createTenant(@Body() dto: CreateTenantDto) {
    return this.platformService.createTenant(dto);
  }

  @Patch('tenants/:id/plan')
  updatePlan(
    @Param('id') id: string,
    @Body() body: { planName?: string; pricingPerWorker?: number; maxWorkers?: number },
  ) {
    return this.platformService.updateTenantPlan(id, body);
  }

  @Patch('tenants/:id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() body: { status: string },
  ) {
    return this.platformService.updateTenantStatus(id, body.status);
  }

  @Get('tenants/:id/users')
  getTenantUsers(@Param('id') tenantId: string) {
    return this.platformService.getTenantUsers(tenantId);
  }

  @Post('tenants/:id/users')
  createTenantUser(
    @Param('id') tenantId: string,
    @Body() dto: CreateTenantUserDto,
  ) {
    return this.platformService.createTenantUser(tenantId, dto);
  }

  @Patch('tenants/:id/users/:userId')
  updateTenantUser(
    @Param('id') tenantId: string,
    @Param('userId') userId: string,
    @Body() dto: UpdateTenantUserDto,
  ) {
    return this.platformService.updateTenantUser(tenantId, userId, dto);
  }

  @Delete('tenants/:id/users/:userId')
  removeTenantUser(
    @Param('id') tenantId: string,
    @Param('userId') userId: string,
  ) {
    return this.platformService.removeTenantUser(tenantId, userId);
  }
}
