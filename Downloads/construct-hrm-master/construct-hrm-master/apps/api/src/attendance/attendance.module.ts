import { Module } from '@nestjs/common';
import { AttendanceController } from './attendance.controller.js';
import { AttendanceService } from './attendance.service.js';
import { AttendanceProcessorService } from './attendance-processor.service.js';
import { VerificationModule } from '../verification/verification.module.js';

@Module({
  imports: [VerificationModule],
  controllers: [AttendanceController],
  providers: [AttendanceService, AttendanceProcessorService],
  exports: [AttendanceService, AttendanceProcessorService]
})
export class AttendanceModule {}
