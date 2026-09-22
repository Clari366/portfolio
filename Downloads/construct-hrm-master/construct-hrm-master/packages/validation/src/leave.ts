import { z } from 'zod';

export const createLeaveRequestSchema = z.object({
  organizationId: z.string().uuid(),
  employeeId: z.string().uuid(),
  leaveTypeId: z.string().uuid(),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  reason: z.string().optional(),
  proofDocumentUrl: z.string().url().optional()
});
