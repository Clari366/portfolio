import { Controller, Get, Post, Body, Patch, Param, Delete, Query, UseGuards, Req } from '@nestjs/common';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { ProjectsService } from './projects.service.js';
import { AuthGuard } from '@nestjs/passport';

@Controller('projects')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post()
  @Roles('OWNER', 'HR_ADMIN', 'PROJECT_MANAGER')
  create(@CurrentTenant() orgId: string, @Body() createData: any) {
    return this.projectsService.create(orgId, createData);
  }

  @Get()
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR')
  findAll(@CurrentTenant() orgId: string, @Req() req: any) {
    return this.projectsService.findAll(orgId, req.user, req.userRole);
  }

  @Get(':id')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR')
  findOne(@CurrentTenant() orgId: string, @Param('id') id: string) {
    return this.projectsService.findOne(orgId, id);
  }

  @Patch(':id')
  @Roles('OWNER', 'HR_ADMIN', 'PROJECT_MANAGER')
  update(@CurrentTenant() orgId: string, @Param('id') id: string, @Body() updateData: any) {
    return this.projectsService.update(orgId, id, updateData);
  }

  @Delete(':id')
  @Roles('OWNER', 'HR_ADMIN')
  remove(@CurrentTenant() orgId: string, @Param('id') id: string) {
    return this.projectsService.remove(orgId, id);
  }

  @Post(':id/sites')
  @Roles('OWNER', 'HR_ADMIN', 'PROJECT_MANAGER', 'SITE_MANAGER')
  createSite(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body() siteData: any
  ) {
    return this.projectsService.createSite(orgId, id, siteData);
  }

  @Post(':id/sites/:siteId/zones')
  @Roles('OWNER', 'HR_ADMIN', 'PROJECT_MANAGER', 'SITE_MANAGER')
  createZone(
    @CurrentTenant() orgId: string,
    @Param('id') projectId: string,
    @Param('siteId') siteId: string,
    @Body() zoneData: any
  ) {
    return this.projectsService.createZone(orgId, projectId, siteId, zoneData);
  }

  @Post('zones/:zoneId/work-assignments')
  @Roles('OWNER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR')
  createWorkAssignment(
    @CurrentTenant() orgId: string,
    @Param('zoneId') zoneId: string,
    @Body() data: any
  ) {
    return this.projectsService.createWorkAssignment(orgId, zoneId, data);
  }

  @Post(':id/employees')
  @Roles('OWNER', 'HR_ADMIN', 'PROJECT_MANAGER', 'SITE_MANAGER')
  assignEmployee(
    @CurrentTenant() orgId: string,
    @Param('id') projectId: string,
    @Body('employeeId') employeeId: string
  ) {
    return this.projectsService.assignEmployee(orgId, projectId, employeeId);
  }

  @Post(':id/contractors')
  @Roles('OWNER', 'HR_ADMIN', 'PROJECT_MANAGER')
  assignContractor(
    @CurrentTenant() orgId: string,
    @Param('id') projectId: string,
    @Body('contractorId') contractorId: string
  ) {
    return this.projectsService.assignContractor(orgId, projectId, contractorId);
  }

  @Get(':id/labour-cost')
  @Roles('OWNER', 'HR_ADMIN', 'PROJECT_MANAGER', 'FINANCE', 'PAYROLL_ADMIN')
  getLabourCost(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Query('periodStart') periodStart?: string,
    @Query('periodEnd') periodEnd?: string
  ) {
    return this.projectsService.calculateLabourCost(orgId, id, periodStart, periodEnd);
  }
}
