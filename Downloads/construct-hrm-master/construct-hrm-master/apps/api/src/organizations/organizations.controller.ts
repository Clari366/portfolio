import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles, AllowAnyRole } from '../common/decorators/roles.decorator.js';
import { OrganizationsService } from './organizations.service.js';

@Controller('organizations')
@UseGuards(AuthGuard('jwt'))
export class OrganizationsController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  @Get('me')
  @UseGuards(TenantGuard, RolesGuard)
  @AllowAnyRole()
  getOrganization(@CurrentTenant() orgId: string) {
    return this.organizationsService.getOrganization(orgId);
  }

  @Patch('me')
  @UseGuards(TenantGuard, RolesGuard)
  @Roles('OWNER', 'HR_ADMIN')
  updateOrganization(
    @CurrentTenant() orgId: string,
    @Body() data: { name?: string },
  ) {
    return this.organizationsService.updateOrganization(orgId, data);
  }

  @Get('dashboard/summary')
  @UseGuards(TenantGuard, RolesGuard)
  @Roles('OWNER', 'HR_ADMIN', 'PROJECT_MANAGER', 'SITE_SUPERVISOR', 'SAFETY_OFFICER', 'TIMEKEEPER')
  getDashboardSummary(
    @CurrentTenant() orgId: string,
    @Query('projectId') projectId?: string,
    @Query('siteId') siteId?: string,
    @Query('tradeId') tradeId?: string,
    @Query('date') date?: string,
  ) {
    return this.organizationsService.getDashboardSummary(orgId, {
      projectId,
      siteId,
      tradeId,
      date,
    });
  }

  @Get('reports/:category')
  @UseGuards(TenantGuard, RolesGuard)
  @Roles('OWNER', 'HR_ADMIN', 'PROJECT_MANAGER')
  getReportData(
    @CurrentTenant() orgId: string,
    @Param('category') category: string,
  ) {
    return this.organizationsService.getReportData(orgId, category);
  }

  @Get('users')
  @UseGuards(TenantGuard, RolesGuard)
  @Roles('OWNER', 'HR_ADMIN')
  getOrganizationUsers(@CurrentTenant() orgId: string) {
    return this.organizationsService.getOrganizationUsers(orgId);
  }

  @Post('users')
  @UseGuards(TenantGuard, RolesGuard)
  @Roles('OWNER', 'HR_ADMIN')
  createOrganizationUser(
    @CurrentTenant() orgId: string,
    @Body()
    data: {
      email: string;
      password?: string;
      firstName: string;
      lastName: string;
      role: string;
    },
  ) {
    return this.organizationsService.createOrganizationUser(orgId, data);
  }

  @Patch('users/:userId/role')
  @UseGuards(TenantGuard, RolesGuard)
  @Roles('OWNER')
  updateUserRole(
    @CurrentTenant() orgId: string,
    @Param('userId') userId: string,
    @Body('role') role: string,
  ) {
    return this.organizationsService.updateUserRole(orgId, userId, role);
  }

  @Delete('users/:userId')
  @UseGuards(TenantGuard, RolesGuard)
  @Roles('OWNER', 'HR_ADMIN')
  removeOrganizationUser(
    @CurrentTenant() orgId: string,
    @Param('userId') userId: string,
  ) {
    return this.organizationsService.removeOrganizationUser(orgId, userId);
  }

  @Get()
  getUserOrganizations(@Req() req: any) {
    return this.organizationsService.getUserOrganizations(req.user.id);
  }
}

