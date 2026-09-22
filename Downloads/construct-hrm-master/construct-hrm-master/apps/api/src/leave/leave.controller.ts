import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { Roles, AllowAnyRole } from '../common/decorators/roles.decorator.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { LeaveService } from './leave.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Controller('leave')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
export class LeaveController {
  constructor(
    private readonly leaveService: LeaveService,
    private readonly prisma: PrismaService,
  ) {}

  // =========================================================================
  // SUMMARY & ANALYTICS
  // =========================================================================

  @Get('summary')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR')
  getSummary(@CurrentTenant() orgId: string) {
    return this.leaveService.getSummary(orgId);
  }

  // =========================================================================
  // LEAVE TYPES
  // =========================================================================

  @Get('types')
  @AllowAnyRole()
  getTypes(@CurrentTenant() orgId: string) {
    return this.leaveService.getTypes(orgId);
  }

  @Post('types')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER')
  createType(@CurrentTenant() orgId: string, @Body() data: any) {
    return this.leaveService.createType(orgId, data);
  }

  @Patch('types/:id')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER')
  updateType(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body() data: any,
  ) {
    return this.leaveService.updateType(orgId, id, data);
  }

  // =========================================================================
  // LEAVE REQUESTS
  // =========================================================================

  @Get('requests')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'PROJECT_MANAGER', 'SITE_MANAGER', 'SUPERVISOR', 'EMPLOYEE')
  getRequests(
    @CurrentTenant() orgId: string,
    @Query('status') status?: string,
    @Query('employeeId') employeeId?: string,
    @Req() req?: any,
  ) {
    return this.leaveService.getRequests(orgId, status, req?.user, req?.userRole, employeeId);
  }

  @Post('requests/:employeeId')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'SUPERVISOR', 'EMPLOYEE')
  async requestLeave(
    @CurrentTenant() orgId: string,
    @Param('employeeId') employeeId: string,
    @Body() data: any,
    @Req() req: any,
  ) {
    // Workers can only request leave for their own employee profile
    if (req.userRole === 'EMPLOYEE' && req.user?.id) {
      const emp = await this.prisma.employee.findFirst({
        where: { id: employeeId, organizationId: orgId },
      });
      if (!emp || emp.userId !== req.user.id) {
        throw new ForbiddenException('Access denied. You can only request leave for your own employee account.');
      }
    }

    return this.leaveService.requestLeave(orgId, employeeId, data, req?.user);
  }

  @Patch('requests/:id/approve')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'SUPERVISOR')
  async approveLeave(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body('level') level: 'SUPERVISOR' | 'HR' = 'HR',
    @Body('comments') comments?: string,
    @Req() req?: any,
  ) {
    if (req?.userRole === 'SUPERVISOR' && req.user?.id) {
      const request = await this.prisma.leaveRequest.findFirst({
        where: { id, organizationId: orgId },
      });
      if (!request) throw new NotFoundException('Leave request not found');

      const assignment = await this.prisma.workAssignment.findFirst({
        where: {
          organizationId: orgId,
          employeeId: request.employeeId,
          supervisorId: req.user.id,
          status: 'IN_PROGRESS',
        },
      });
      if (!assignment) {
        throw new ForbiddenException('Access denied. You can only approve leave for your assigned crew.');
      }
    }

    return this.leaveService.approveLeave(orgId, id, level, req?.user, req?.userRole, comments);
  }

  @Patch('requests/:id/reject')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'SUPERVISOR')
  async rejectLeave(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body('reason') reason?: string,
    @Body('comments') comments?: string,
    @Req() req?: any,
  ) {
    const rejectionReason = reason || comments || 'Operational requirement at construction site';

    if (req?.userRole === 'SUPERVISOR' && req.user?.id) {
      const request = await this.prisma.leaveRequest.findFirst({
        where: { id, organizationId: orgId },
      });
      if (!request) throw new NotFoundException('Leave request not found');

      const assignment = await this.prisma.workAssignment.findFirst({
        where: {
          organizationId: orgId,
          employeeId: request.employeeId,
          supervisorId: req.user.id,
          status: 'IN_PROGRESS',
        },
      });
      if (!assignment) {
        throw new ForbiddenException('Access denied. You can only reject leave for your assigned crew.');
      }
    }

    return this.leaveService.rejectLeave(orgId, id, rejectionReason, req?.user, req?.userRole);
  }

  @Patch('requests/:id/cancel')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'SUPERVISOR', 'EMPLOYEE')
  async cancelLeave(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body('reason') reason?: string,
    @Req() req?: any,
  ) {
    const request = await this.prisma.leaveRequest.findFirst({
      where: { id, organizationId: orgId },
      include: { employee: true },
    });
    if (!request) throw new NotFoundException('Leave request not found');

    if (req?.userRole === 'EMPLOYEE' && req.user?.id) {
      if (request.employee.userId !== req.user.id) {
        throw new ForbiddenException('Access denied. You can only cancel your own leave requests.');
      }
    }

    return this.leaveService.cancelLeave(orgId, id, req?.user, req?.userRole, reason);
  }

  // =========================================================================
  // LEAVE BALANCES
  // =========================================================================

  @Get('balances')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER')
  async getAllBalances(
    @CurrentTenant() orgId: string,
    @Query('year') year?: string,
    @Query('search') search?: string,
  ) {
    const y = year ? parseInt(year, 10) : undefined;
    return this.leaveService.getAllBalances(orgId, y, search);
  }

  @Get('balances/:employeeId')
  @Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'SUPERVISOR', 'EMPLOYEE')
  async getBalance(
    @CurrentTenant() orgId: string,
    @Param('employeeId') employeeId: string,
    @Query('year') year?: string,
    @Req() req?: any,
  ) {
    if (req?.userRole === 'EMPLOYEE' && req?.user?.id) {
      const emp = await this.prisma.employee.findFirst({
        where: { id: employeeId, organizationId: orgId },
      });
      if (!emp || emp.userId !== req.user.id) {
        throw new ForbiddenException('Access denied. You can only view your own leave balance.');
      }
    }

    const y = year ? parseInt(year, 10) : undefined;
    return this.leaveService.getBalance(orgId, employeeId, y);
  }

  @Patch('balances/:id/adjust')
  @Roles('OWNER', 'HR_ADMIN')
  adjustBalance(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body() body: { allocatedChange?: number; carriedForwardChange?: number; reason: string },
    @Req() req: any,
  ) {
    return this.leaveService.adjustBalance(orgId, id, body, req?.user);
  }

  @Post('balances/initialize')
  @Roles('OWNER', 'HR_ADMIN')
  initializeBalances(
    @CurrentTenant() orgId: string,
    @Body() body: { employeeId: string; year?: number | string },
  ) {
    const year = body?.year ? parseInt(body.year.toString(), 10) : new Date().getFullYear();
    return this.leaveService.initializeBalances(orgId, body.employeeId, year);
  }

  @Post('balances/bulk-initialize')
  @Roles('OWNER', 'HR_ADMIN')
  bulkInitializeBalances(
    @CurrentTenant() orgId: string,
    @Body() body: { year?: number | string },
  ) {
    const year = body?.year ? parseInt(body.year.toString(), 10) : new Date().getFullYear();
    return this.leaveService.bulkInitializeBalances(orgId, year);
  }
}
