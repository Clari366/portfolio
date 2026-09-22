import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { TenantGuard } from './guards/tenant.guard.js';
import { RolesGuard } from './guards/roles.guard.js';

@Module({
  imports: [PrismaModule],
  providers: [TenantGuard, RolesGuard],
  exports: [TenantGuard, RolesGuard, PrismaModule],
})
export class CommonModule {}
