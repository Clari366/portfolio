import { Controller, Get, Post, Body, Param, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles, AllowAnyRole } from '../common/decorators/roles.decorator.js';
import { ContractorsService } from './contractors.service.js';

@Controller()
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
export class ContractorsController {
  constructor(private readonly contractorsService: ContractorsService) {}

  @Get('contractors')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER')
  findAllContractors(@CurrentTenant() orgId: string) {
    return this.contractorsService.findAllContractors(orgId);
  }

  @Get('contractors/:id')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'CONTRACTOR')
  findContractor(@CurrentTenant() orgId: string, @Param('id') id: string) {
    return this.contractorsService.findContractor(orgId, id);
  }

  @Post('contractors')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER')
  createContractor(@CurrentTenant() orgId: string, @Body() data: any) {
    return this.contractorsService.createContractor(orgId, data);
  }

  @Get('trades')
  @AllowAnyRole()
  findAllTrades(@CurrentTenant() orgId: string) {
    return this.contractorsService.findAllTrades(orgId);
  }

  @Post('trades')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER')
  createTrade(@CurrentTenant() orgId: string, @Body() data: any) {
    return this.contractorsService.createTrade(orgId, data);
  }
}
