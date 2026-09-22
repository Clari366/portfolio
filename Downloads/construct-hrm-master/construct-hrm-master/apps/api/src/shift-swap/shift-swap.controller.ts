import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { ShiftSwapService } from './shift-swap.service.js';

@Controller('shift-swaps')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
@Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'SUPERVISOR', 'SITE_MANAGER', 'EMPLOYEE')
export class ShiftSwapController {
  constructor(private readonly shiftSwapService: ShiftSwapService) {}

  @Get()
  getSwapRequests(@CurrentTenant() orgId: string, @Query('status') status?: string) {
    return this.shiftSwapService.getSwapRequests(orgId, status);
  }

  @Post()
  createSwapRequest(@CurrentTenant() orgId: string, @Body() data: any) {
    return this.shiftSwapService.createSwapRequest(orgId, data);
  }

  @Patch(':id/respond')
  respondToSwap(@CurrentTenant() orgId: string, @Param('id') id: string, @Body() body: { action: 'ACCEPT' | 'REJECT' }) {
    return this.shiftSwapService.respondToSwap(orgId, id, body.action);
  }

  @Patch(':id/approve')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'SUPERVISOR', 'SITE_MANAGER')
  approveSwap(@CurrentTenant() orgId: string, @Param('id') id: string) {
    return this.shiftSwapService.approveSwap(orgId, id);
  }

  @Patch(':id/cancel')
  cancelSwap(@CurrentTenant() orgId: string, @Param('id') id: string) {
    return this.shiftSwapService.cancelSwap(orgId, id);
  }
}
