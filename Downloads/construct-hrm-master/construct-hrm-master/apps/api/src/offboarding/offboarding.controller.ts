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
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { OffboardingService } from './offboarding.service.js';

@Controller('offboarding')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
@Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER')
export class OffboardingController {
  constructor(private readonly offboardingService: OffboardingService) {}

  @Post('exit-requests')
  initiateExit(
    @CurrentTenant() orgId: string,
    @Body()
    body: {
      employeeId: string;
      exitType: string;
      reason?: string;
      lastWorkingDate?: string;
      initiatedBy?: string;
    },
    @Req() req: any,
  ) {
    const initiatedBy = body.initiatedBy || req.user?.id || req.user?.sub;
    return this.offboardingService.initiateExit(orgId, {
      ...body,
      initiatedBy,
    });
  }

  @Get('exit-requests')
  getExitRequests(
    @CurrentTenant() orgId: string,
    @Query('status') status?: string,
  ) {
    return this.offboardingService.getExitRequests(orgId, status);
  }

  @Get('exit-requests/:id')
  getExitRequest(@CurrentTenant() orgId: string, @Param('id') id: string) {
    return this.offboardingService.getExitRequest(orgId, id);
  }

  @Patch('exit-requests/:id/status')
  advanceStatus(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body('status') status?: string,
  ) {
    return this.offboardingService.advanceStatus(orgId, id, status);
  }

  @Post('exit-requests/:id/settlement')
  calculateSettlement(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body()
    overrides: {
      bonusAmount?: number;
      deductions?: number;
      leaveEncashment?: number;
      gratuity?: number;
      daysWorked?: number;
    },
    @Req() req: any,
  ) {
    const processedBy = req.user?.id || req.user?.sub;
    return this.offboardingService.calculateSettlement(
      orgId,
      id,
      overrides,
      processedBy,
    );
  }

  @Patch('settlements/:id/approve')
  approveSettlement(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body('processedBy') processedByBody?: string,
    @Req() req?: any,
  ) {
    const processedBy = processedByBody || req?.user?.id || req?.user?.sub;
    return this.offboardingService.approveSettlement(orgId, id, processedBy);
  }
}
