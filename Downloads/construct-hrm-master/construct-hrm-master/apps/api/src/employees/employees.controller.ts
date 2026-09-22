import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Req } from '@nestjs/common';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles, AllowAnyRole } from '../common/decorators/roles.decorator.js';
import { EmployeesService } from './employees.service.js';
import { AuthGuard } from '@nestjs/passport';

@Controller('employees')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
export class EmployeesController {
  constructor(private readonly employeesService: EmployeesService) {}

  @Post()
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER')
  create(@CurrentTenant() orgId: string, @Body() createData: any) {
    return this.employeesService.create(orgId, createData);
  }

  @Get()
  @AllowAnyRole()
  findAll(@CurrentTenant() orgId: string, @Req() req: any) {
    return this.employeesService.findAll(orgId, req.user, req.userRole);
  }

  @Get(':id')
  @AllowAnyRole()
  findOne(@CurrentTenant() orgId: string, @Param('id') id: string) {
    return this.employeesService.findOne(orgId, id);
  }

  @Patch(':id')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER')
  update(@CurrentTenant() orgId: string, @Param('id') id: string, @Body() updateData: any) {
    return this.employeesService.update(orgId, id, updateData);
  }

  @Delete(':id')
  @Roles('OWNER', 'HR_ADMIN')
  remove(@CurrentTenant() orgId: string, @Param('id') id: string) {
    return this.employeesService.remove(orgId, id);
  }
}
