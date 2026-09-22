import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { TrainingService } from './training.service.js';

@Controller('training')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
@Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'SAFETY_OFFICER', 'SITE_MANAGER', 'SUPERVISOR')
export class TrainingController {
  constructor(private readonly trainingService: TrainingService) {}

  @Get('assignments')
  getAssignments(@CurrentTenant() orgId: string, @Query('status') status?: string) {
    return this.trainingService.getAssignments(orgId, status);
  }

  @Get('overdue')
  getOverdue(@CurrentTenant() orgId: string) {
    return this.trainingService.getOverdue(orgId);
  }

  @Post('assign')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'SAFETY_OFFICER')
  assignTraining(@CurrentTenant() orgId: string, @Body() data: any, @Req() req: any) {
    return this.trainingService.assignTraining(orgId, { ...data, assignedBy: req.user?.id || req.user?.sub });
  }

  @Post('bulk-assign')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'SAFETY_OFFICER')
  bulkAssign(@CurrentTenant() orgId: string, @Body() data: any, @Req() req: any) {
    return this.trainingService.bulkAssign(orgId, { ...data, assignedBy: req.user?.id || req.user?.sub });
  }

  @Patch('assignments/:id/status')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'SAFETY_OFFICER', 'SUPERVISOR')
  updateStatus(@CurrentTenant() orgId: string, @Param('id') id: string, @Body() body: { status: string }) {
    return this.trainingService.updateStatus(orgId, id, body.status);
  }

  @Post('check-overdue')
  @Roles('OWNER', 'HR_ADMIN', 'SAFETY_OFFICER')
  markOverdue(@CurrentTenant() orgId: string) {
    return this.trainingService.markOverdue(orgId);
  }
}
