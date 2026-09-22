import { Controller, Get, UseGuards, Query } from '@nestjs/common';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { DocumentsService } from './documents.service.js';
import { AuthGuard } from '@nestjs/passport';

@Controller('documents')
@UseGuards(AuthGuard('jwt'), TenantGuard, RolesGuard)
@Roles('OWNER', 'HR_ADMIN', 'HR_MANAGER', 'SAFETY_OFFICER')
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Get()
  getDocuments(@CurrentTenant() orgId: string) {
    return this.documentsService.getDocuments(orgId);
  }

  @Get('training')
  getTrainingRecords(@CurrentTenant() orgId: string) {
    return this.documentsService.getTrainingRecords(orgId);
  }

  @Get('expiring')
  getExpiring(
    @CurrentTenant() orgId: string,
    @Query('days') days?: string
  ) {
    const d = days ? parseInt(days, 10) : 30;
    return this.documentsService.getExpiringRecords(orgId, d);
  }
}
