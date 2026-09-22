import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { CertificationsService } from './certifications.service.js';

@Controller('certifications')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
@Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'SAFETY_OFFICER', 'SITE_MANAGER')
export class CertificationsController {
  constructor(private readonly certService: CertificationsService) {}

  @Get()
  findAll(@CurrentTenant() orgId: string, @Query('status') status?: string) {
    return this.certService.findAll(orgId, status);
  }

  @Get('expiring')
  getExpiring(@CurrentTenant() orgId: string, @Query('days') days?: string) {
    return this.certService.getExpiring(orgId, days ? parseInt(days) : 30);
  }

  @Get('employee/:employeeId')
  findByEmployee(@CurrentTenant() orgId: string, @Param('employeeId') employeeId: string) {
    return this.certService.findByEmployee(orgId, employeeId);
  }

  @Post()
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'SAFETY_OFFICER')
  create(@CurrentTenant() orgId: string, @Body() data: any) {
    return this.certService.create(orgId, data);
  }

  @Patch(':id')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'SAFETY_OFFICER')
  update(@CurrentTenant() orgId: string, @Param('id') id: string, @Body() data: any) {
    return this.certService.update(orgId, id, data);
  }

  @Post('check-expired')
  @Roles('OWNER', 'HR_ADMIN', 'SAFETY_OFFICER')
  checkExpired(@CurrentTenant() orgId: string) {
    return this.certService.checkAndUpdateExpired(orgId);
  }
}
