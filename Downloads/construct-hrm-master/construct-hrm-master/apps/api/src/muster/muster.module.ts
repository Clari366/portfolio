import { Module } from '@nestjs/common';
import { MusterService } from './muster.service.js';
import { MusterController } from './muster.controller.js';

@Module({
  controllers: [MusterController],
  providers: [MusterService],
  exports: [MusterService],
})
export class MusterModule {}
