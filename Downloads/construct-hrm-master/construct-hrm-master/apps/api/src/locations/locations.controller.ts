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
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles, AllowAnyRole } from '../common/decorators/roles.decorator.js';
import { LocationsService } from './locations.service.js';

@Controller('locations')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
export class LocationsController {
  constructor(private readonly locationsService: LocationsService) {}

  @Post()
  @Roles('OWNER', 'HR_ADMIN', 'PROJECT_MANAGER', 'SITE_MANAGER')
  create(@CurrentTenant() orgId: string, @Body() data: any) {
    return this.locationsService.create(orgId, data);
  }

  @Get()
  @AllowAnyRole()
  findAll(@CurrentTenant() orgId: string, @Query() query: any) {
    return this.locationsService.findAll(orgId, query);
  }

  @Get(':id')
  @AllowAnyRole()
  findOne(@CurrentTenant() orgId: string, @Param('id') id: string) {
    return this.locationsService.findOne(orgId, id);
  }

  @Patch(':id')
  @Roles('OWNER', 'HR_ADMIN', 'PROJECT_MANAGER', 'SITE_MANAGER')
  update(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body() data: any,
  ) {
    return this.locationsService.update(orgId, id, data);
  }

  @Delete(':id')
  @Roles('OWNER', 'HR_ADMIN')
  remove(@CurrentTenant() orgId: string, @Param('id') id: string) {
    return this.locationsService.remove(orgId, id);
  }

  @Post(':id/verify-geofence')
  @AllowAnyRole()
  verifyGeofence(
    @CurrentTenant() orgId: string,
    @Param('id') id: string,
    @Body() body: { latitude: number; longitude: number },
  ) {
    return this.locationsService.verifyGeofence(
      orgId,
      id,
      body.latitude,
      body.longitude,
    );
  }
}
