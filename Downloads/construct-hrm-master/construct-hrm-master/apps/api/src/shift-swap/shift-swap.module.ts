import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ShiftSwapController } from './shift-swap.controller.js';
import { ShiftSwapService } from './shift-swap.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [ShiftSwapController],
  providers: [ShiftSwapService],
  exports: [ShiftSwapService],
})
export class ShiftSwapModule {}
