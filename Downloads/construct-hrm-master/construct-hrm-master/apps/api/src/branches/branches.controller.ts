import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles, AllowAnyRole } from '../common/decorators/roles.decorator.js';
import { BranchesService } from './branches.service.js';
import type {
  CreateBranchDto,
  UpdateBranchDto,
  CreateDepartmentDto,
  UpdateDepartmentDto,
} from './branches.service.js';

@Controller()
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
export class BranchesController {
  constructor(private readonly branchesService: BranchesService) {}

  // ==========================================
  // BRANCH ENDPOINTS
  // ==========================================

  @Get('branches')
  @AllowAnyRole()
  findAllBranches(@CurrentTenant() orgId: string) {
    return this.branchesService.findAllBranches(orgId);
  }

  @Post('branches')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER')
  createBranch(
    @CurrentTenant() orgId: string,
    @Body() dto: CreateBranchDto,
  ) {
    return this.branchesService.createBranch(orgId, dto);
  }

  @Get('branches/:id')
  @AllowAnyRole()
  findBranch(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
  ) {
    return this.branchesService.findBranch(orgId, id);
  }

  @Patch('branches/:id')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER')
  updateBranch(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body() dto: UpdateBranchDto,
  ) {
    return this.branchesService.updateBranch(orgId, id, dto);
  }

  @Delete('branches/:id')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER')
  removeBranch(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
  ) {
    return this.branchesService.removeBranch(orgId, id);
  }

  @Get('branches/:id/departments')
  @AllowAnyRole()
  findBranchDepartments(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
  ) {
    return this.branchesService.findBranchDepartments(orgId, id);
  }

  // ==========================================
  // DEPARTMENT ENDPOINTS
  // ==========================================

  @Get('departments')
  @AllowAnyRole()
  findAllDepartments(@CurrentTenant() orgId: string) {
    return this.branchesService.findAllDepartments(orgId);
  }

  @Get('departments/:id')
  @AllowAnyRole()
  findDepartment(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
  ) {
    return this.branchesService.findDepartment(orgId, id);
  }

  @Post('departments')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER')
  createDepartment(
    @CurrentTenant() orgId: string,
    @Body() dto: CreateDepartmentDto,
  ) {
    return this.branchesService.createDepartment(orgId, dto);
  }

  @Patch('departments/:id')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER')
  updateDepartment(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body() dto: UpdateDepartmentDto,
  ) {
    return this.branchesService.updateDepartment(orgId, id, dto);
  }

  @Delete('departments/:id')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER')
  removeDepartment(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
  ) {
    return this.branchesService.removeDepartment(orgId, id);
  }
}
