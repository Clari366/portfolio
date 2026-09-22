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
import { Roles } from '../common/decorators/roles.decorator.js';
import { OnboardingService } from './onboarding.service.js';

export interface CreateTaskTemplateDto {
  title: string;
  description?: string;
  isRequired?: boolean;
}

export interface CreateTemplateDto {
  name: string;
  tasks?: CreateTaskTemplateDto[];
}

export interface CreateInstanceDto {
  employeeId: string;
  templateId: string;
}

export interface UpdateTaskStatusDto {
  status: string;
}

@Controller('onboarding')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
@Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'SUPERVISOR')
export class OnboardingController {
  constructor(private readonly onboardingService: OnboardingService) {}

  @Get('templates')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER')
  getTemplates(@CurrentTenant() orgId: string) {
    return this.onboardingService.findAllTemplates(orgId);
  }

  @Post('templates')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER')
  createTemplate(
    @CurrentTenant() orgId: string,
    @Body() dto: CreateTemplateDto,
  ) {
    return this.onboardingService.createTemplate(orgId, dto);
  }

  @Get('templates/:id')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER')
  getTemplate(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
  ) {
    return this.onboardingService.findTemplateById(orgId, id);
  }

  @Delete('templates/:id')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER')
  deleteTemplate(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
  ) {
    return this.onboardingService.deleteTemplate(orgId, id);
  }

  @Post('instances')
  createInstance(
    @CurrentTenant() orgId: string,
    @Body() dto: CreateInstanceDto,
  ) {
    return this.onboardingService.createInstance(orgId, dto);
  }

  @Get('instances')
  getInstances(@CurrentTenant() orgId: string) {
    return this.onboardingService.findAllInstances(orgId);
  }

  @Get('instances/:id')
  getInstance(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
  ) {
    return this.onboardingService.findInstanceById(orgId, id);
  }

  @Patch('instances/:id/tasks/:taskId')
  updateTaskStatus(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Param('taskId') taskId: string,
    @Body() dto: UpdateTaskStatusDto,
  ) {
    return this.onboardingService.updateTaskStatus(orgId, id, taskId, dto.status);
  }

  @Post('instances/:id/complete')
  completeInstance(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
  ) {
    return this.onboardingService.completeInstance(orgId, id);
  }
}
