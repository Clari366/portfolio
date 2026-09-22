import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ComplianceService } from './compliance.service.js';
import { StatutoryRulesService } from './statutory-rules.service.js';
import { ComplianceController } from './compliance.controller.js';

@Module({
  imports: [PrismaModule],
  controllers: [ComplianceController],
  providers: [ComplianceService, StatutoryRulesService],
  exports: [ComplianceService, StatutoryRulesService],
})
export class ComplianceModule {}
