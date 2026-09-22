import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { MusterService } from './muster.service.js';
import type { CreateMusterDto } from './muster.service.js';

@Controller('musters')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
export class MusterController {
  constructor(private readonly musterService: MusterService) {}

  /**
   * POST /musters — create muster (auto-populates counts from DailyAttendance)
   * Allowed roles: OWNER, SITE_MANAGER, SUPERVISOR
   */
  @Post()
  @Roles('OWNER', 'SITE_MANAGER', 'SUPERVISOR')
  createMuster(
    @CurrentTenant() orgId: string,
    @Req() req: any,
    @Body() body: CreateMusterDto,
  ) {
    const userId = req.user?.id || req.user?.sub;
    return this.musterService.create(orgId, userId, body);
  }

  /**
   * GET /musters — list with date range + projectId filters
   */
  @Get()
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR')
  getMusters(
    @CurrentTenant() orgId: string,
    @Query('projectId') projectId?: string,
    @Query('siteId') siteId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.musterService.findAll(orgId, {
      projectId,
      siteId,
      startDate,
      endDate,
      status,
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
  }

  /**
   * GET /musters/:id — get one muster by ID
   */
  @Get(':id')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR')
  getMusterById(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
  ) {
    return this.musterService.findOne(orgId, id);
  }

  /**
   * PATCH /musters/:id/submit — supervisor submits (DRAFT → SUBMITTED)
   * Allowed roles: OWNER, SITE_MANAGER, SUPERVISOR
   */
  @Patch(':id/submit')
  @Roles('OWNER', 'SITE_MANAGER', 'SUPERVISOR')
  submitMuster(
    @CurrentTenant() orgId: string,
    @Req() req: any,
    @Param('id') id: string,
  ) {
    const userId = req.user?.id || req.user?.sub;
    return this.musterService.submit(orgId, id, userId);
  }

  /**
   * PATCH /musters/:id/approve — manager approves (SUBMITTED → APPROVED)
   * Allowed roles: OWNER, PROJECT_MANAGER, SITE_MANAGER
   */
  @Patch(':id/approve')
  @Roles('OWNER', 'PROJECT_MANAGER', 'SITE_MANAGER')
  approveMuster(
    @CurrentTenant() orgId: string,
    @Req() req: any,
    @Param('id') id: string,
  ) {
    const approverUserId = req.user?.id || req.user?.sub;
    return this.musterService.approve(orgId, id, approverUserId);
  }
}
