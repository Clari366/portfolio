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
import { AssetsService } from './assets.service.js';

@Controller('assets')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
@Roles('OWNER', 'HR_ADMIN', 'SITE_MANAGER', 'SAFETY_OFFICER')
export class AssetsController {
  constructor(private readonly assetsService: AssetsService) {}

  @Get()
  findAll(
    @CurrentTenant() orgId: string,
    @Query('category') category?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    return this.assetsService.findAll(orgId, { category, status, search });
  }

  @Post()
  create(
    @CurrentTenant() orgId: string,
    @Body()
    data: {
      name: string;
      assetCode: string;
      category: string;
      status?: string;
      purchaseDate?: string;
      purchaseCost?: number;
    },
  ) {
    return this.assetsService.create(orgId, data);
  }

  @Get('employee/:employeeId')
  findByEmployee(
    @CurrentTenant() orgId: string,
    @Param('employeeId') employeeId: string,
  ) {
    return this.assetsService.findByEmployee(orgId, employeeId);
  }

  @Get(':id')
  findOne(@CurrentTenant() orgId: string, @Param('id') id: string) {
    return this.assetsService.findOne(orgId, id);
  }

  @Patch(':id')
  update(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body()
    data: {
      name?: string;
      assetCode?: string;
      category?: string;
      status?: string;
      purchaseDate?: string;
      purchaseCost?: number;
    },
  ) {
    return this.assetsService.update(orgId, id, data);
  }

  @Post(':id/assign')
  assign(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body() data: { employeeId: string; assignedBy?: string },
    @Req() req: any,
  ) {
    const assignedBy = data.assignedBy || req.user?.id || req.user?.sub;
    return this.assetsService.assign(orgId, id, {
      employeeId: data.employeeId,
      assignedBy,
    });
  }

  @Post(':id/return')
  returnAsset(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body() data: { returnCondition?: string },
  ) {
    return this.assetsService.returnAsset(orgId, id, data?.returnCondition);
  }
}
