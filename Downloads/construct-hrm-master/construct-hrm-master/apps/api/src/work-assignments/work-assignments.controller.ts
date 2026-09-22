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
import { WorkAssignmentsService } from './work-assignments.service.js';

@Controller('work-assignments')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
export class WorkAssignmentsController {
  constructor(private readonly workAssignmentsService: WorkAssignmentsService) {}

  @Post()
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER')
  create(@CurrentTenant() orgId: string, @Body() data: any) {
    return this.workAssignmentsService.create(orgId, data);
  }

  @Get()
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR')
  findAll(@CurrentTenant() orgId: string, @Query() query: any) {
    return this.workAssignmentsService.findAll(orgId, query);
  }

  @Get('worker/:employeeId/active')
  @AllowAnyRole()
  getActiveByWorker(
    @CurrentTenant() orgId: string,
    @Param('employeeId') employeeId: string,
  ) {
    return this.workAssignmentsService.getActiveByWorker(orgId, employeeId);
  }

  @Get('supervisors')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR')
  getSupervisors(@CurrentTenant() orgId: string) {
    return this.workAssignmentsService.getSupervisors(orgId);
  }

  @Get(':id')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR')
  findOne(@CurrentTenant() orgId: string, @Param('id') id: string) {
    return this.workAssignmentsService.findOne(orgId, id);
  }

  @Patch(':id/transfer')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER')
  transfer(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body() transferData: any,
  ) {
    return this.workAssignmentsService.transfer(orgId, id, transferData);
  }

  @Delete(':id')
  @Roles('OWNER', 'HR_ADMIN')
  remove(@CurrentTenant() orgId: string, @Param('id') id: string) {
    return this.workAssignmentsService.remove(orgId, id);
  }
}
