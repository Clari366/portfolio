import {
  Controller,
  Get,
  Post,
  Patch,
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
import { OvertimeService } from './overtime.service.js';

@Controller('overtime')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
export class OvertimeController {
  constructor(private readonly overtimeService: OvertimeService) {}

  @Post()
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR', 'EMPLOYEE')
  create(
    @CurrentTenant() orgId: string,
    @Body() data: any,
    @Req() req: any,
  ) {
    return this.overtimeService.create(orgId, data, req.user);
  }

  @Get()
  @AllowAnyRole()
  findAll(
    @CurrentTenant() orgId: string,
    @Query() query: any,
    @Req() req: any,
  ) {
    return this.overtimeService.findAll(orgId, query, req.user, req.userRole);
  }

  @Get(':id')
  @AllowAnyRole()
  findOne(@CurrentTenant() orgId: string, @Param('id') id: string) {
    return this.overtimeService.findOne(orgId, id);
  }

  @Patch(':id/approve')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR')
  approve(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body() approveData: any,
    @Req() req: any,
  ) {
    return this.overtimeService.approve(orgId, id, approveData, req.user, req.userRole);
  }

  @Patch(':id/reject')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR')
  reject(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body() rejectData: any,
    @Req() req: any,
  ) {
    return this.overtimeService.reject(orgId, id, rejectData, req.user);
  }
}
