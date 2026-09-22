import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { SalaryService } from './salary.service.js';
import type { ComponentInput } from './salary.service.js';

@Controller('salary')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
export class SalaryController {
  constructor(private readonly salaryService: SalaryService) {}

  @Post('structures')
  @Roles('OWNER', 'HR_ADMIN', 'PAYROLL_ADMIN')
  createStructure(
    @CurrentTenant() orgId: string,
    @Body() data: { name: string; description?: string; effectiveFrom: string; components: ComponentInput[] },
  ) {
    return this.salaryService.createStructure(orgId, data);
  }

  @Get('structures')
  @Roles('OWNER', 'HR_ADMIN', 'PAYROLL_ADMIN', 'FINANCE')
  findAllStructures(@CurrentTenant() orgId: string) {
    return this.salaryService.findAllStructures(orgId);
  }

  @Get('structures/:id')
  @Roles('OWNER', 'HR_ADMIN', 'PAYROLL_ADMIN', 'FINANCE')
  findOneStructure(@CurrentTenant() orgId: string, @Param('id') id: string) {
    return this.salaryService.findOneStructure(orgId, id);
  }

  @Patch('structures/:id')
  @Roles('OWNER', 'HR_ADMIN', 'PAYROLL_ADMIN')
  updateStructure(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body() data: any,
  ) {
    return this.salaryService.updateStructure(orgId, id, data);
  }

  @Delete('structures/:id')
  @Roles('OWNER', 'HR_ADMIN', 'PAYROLL_ADMIN')
  deactivateStructure(@CurrentTenant() orgId: string, @Param('id') id: string) {
    return this.salaryService.deactivateStructure(orgId, id);
  }

  @Post('structures/:id/components')
  @Roles('OWNER', 'HR_ADMIN', 'PAYROLL_ADMIN')
  addComponent(
    @Param('id') structureId: string,
    @Body() data: ComponentInput,
  ) {
    return this.salaryService.addComponent(structureId, data);
  }

  @Delete('components/:id')
  @Roles('OWNER', 'HR_ADMIN', 'PAYROLL_ADMIN')
  removeComponent(@Param('id') componentId: string) {
    return this.salaryService.removeComponent(componentId);
  }

  @Post('structures/:id/breakdown')
  @Roles('OWNER', 'HR_ADMIN', 'PAYROLL_ADMIN', 'FINANCE')
  calculateCTCBreakdown(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body('grossSalary') grossSalary: number,
  ) {
    return this.salaryService.calculateCTCBreakdown(orgId, id, grossSalary);
  }

  @Post('assign')
  @Roles('OWNER', 'HR_ADMIN', 'PAYROLL_ADMIN')
  assignToEmployee(
    @CurrentTenant() orgId: string,
    @Body() data: { employeeId: string; structureId: string },
  ) {
    return this.salaryService.assignToEmployee(orgId, data.employeeId, data.structureId);
  }

  @Post('templates/indian')
  @Roles('OWNER', 'HR_ADMIN', 'PAYROLL_ADMIN')
  createStandardIndianTemplate(@CurrentTenant() orgId: string) {
    return this.salaryService.createStandardIndianTemplate(orgId);
  }
}
