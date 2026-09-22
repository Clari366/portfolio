import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { WorkAssignmentsService } from './work-assignments.service.js';
import { WorkAssignmentsController } from './work-assignments.controller.js';

@Module({
  imports: [PrismaModule],
  controllers: [WorkAssignmentsController],
  providers: [WorkAssignmentsService],
  exports: [WorkAssignmentsService],
})
export class WorkAssignmentsModule {}
