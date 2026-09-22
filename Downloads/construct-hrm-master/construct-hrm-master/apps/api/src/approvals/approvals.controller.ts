import { Controller, Get, Post, Delete, Patch, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { ApprovalService } from './approvals.service.js';

@Controller('approvals')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
export class ApprovalsController {
  constructor(private readonly approvalService: ApprovalService) {}

  // ========== CHAINS (Admin) ==========
  @Get('chains')
  @Roles('OWNER', 'HR_ADMIN')
  getChains(@CurrentTenant() orgId: string) {
    return this.approvalService.getChains(orgId);
  }

  @Post('chains')
  @Roles('OWNER', 'HR_ADMIN')
  createChain(@CurrentTenant() orgId: string, @Body() data: any) {
    return this.approvalService.createChain(orgId, data);
  }

  @Delete('chains/:id')
  @Roles('OWNER', 'HR_ADMIN')
  deleteChain(@CurrentTenant() orgId: string, @Param('id') id: string) {
    return this.approvalService.deleteChain(orgId, id);
  }

  @Post('chains/seed')
  @Roles('OWNER', 'HR_ADMIN')
  seedDefaults(@CurrentTenant() orgId: string) {
    return this.approvalService.seedDefaultChains(orgId);
  }

  // ========== REQUESTS ==========
  @Post('submit')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR', 'EMPLOYEE')
  submitForApproval(@CurrentTenant() orgId: string, @Body() data: any) {
    return this.approvalService.submitForApproval(orgId, data);
  }

  @Get('pending')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR')
  getPending(@CurrentTenant() orgId: string, @Req() req: any) {
    const userRole = req.userRole || 'EMPLOYEE';
    return this.approvalService.getPendingApprovals(orgId, userRole, req.user?.id);
  }

  @Get('requests')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER')
  getAllRequests(@CurrentTenant() orgId: string, @Query('status') status?: string) {
    return this.approvalService.getAllRequests(orgId, status);
  }

  @Patch('requests/:id/action')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR')
  takeAction(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body() data: any,
    @Req() req: any
  ) {
    return this.approvalService.takeAction(orgId, id, {
      ...data,
      actorId: req.user?.id || req.user?.sub,
      actorRole: req.userRole || data.actorRole,
    });
  }
}
