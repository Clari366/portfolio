import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { Roles, AllowAnyRole } from '../common/decorators/roles.decorator.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { HolidaysService } from './holidays.service.js';

@Controller('holidays')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
export class HolidaysController {
  constructor(private readonly holidaysService: HolidaysService) {}

  @Get()
  @AllowAnyRole()
  findAll(
    @CurrentTenant() orgId: string,
    @Query('year') year?: string,
    @Query('state') state?: string,
    @Query('type') type?: string,
    @Query('isOptional') isOptional?: string,
    @Query('exactState') exactState?: string,
  ) {
    return this.holidaysService.findAll(orgId, {
      year,
      state,
      type,
      isOptional,
      exactState,
    });
  }

  @Post('seed-india')
  @Roles('OWNER', 'HR_ADMIN')
  seedIndianHolidays(
    @CurrentTenant() orgId: string,
    @Body('year') bodyYear?: number | string,
    @Query('year') queryYear?: number | string,
  ) {
    const rawYear = bodyYear ?? queryYear ?? new Date().getFullYear();
    const year = parseInt(rawYear.toString(), 10);
    return this.holidaysService.seedIndianHolidays(orgId, year);
  }

  @Post()
  @Roles('OWNER', 'HR_ADMIN')
  create(@CurrentTenant() orgId: string, @Body() data: any) {
    return this.holidaysService.create(orgId, data);
  }

  @Get(':id')
  @AllowAnyRole()
  findOne(@CurrentTenant() orgId: string, @Param('id') id: string) {
    return this.holidaysService.findOne(orgId, id);
  }

  @Patch(':id')
  @Roles('OWNER', 'HR_ADMIN')
  update(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body() data: any,
  ) {
    return this.holidaysService.update(orgId, id, data);
  }

  @Delete(':id')
  @Roles('OWNER', 'HR_ADMIN')
  delete(@CurrentTenant() orgId: string, @Param('id') id: string) {
    return this.holidaysService.delete(orgId, id);
  }
}
