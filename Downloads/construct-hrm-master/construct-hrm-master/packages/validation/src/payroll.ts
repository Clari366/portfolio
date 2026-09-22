import { z } from 'zod';

export const generatePayrollSchema = z.object({
  organizationId: z.string().uuid(),
  periodStart: z.coerce.date(),
  periodEnd: z.coerce.date()
});

export const createAdvanceSchema = z.object({
  organizationId: z.string().uuid(),
  employeeId: z.string().uuid(),
  amount: z.number().min(1, 'Amount must be greater than 0'),
  dateGiven: z.coerce.date(),
  reason: z.string().optional(),
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'REPAID'])
});
