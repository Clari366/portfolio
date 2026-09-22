import { z } from 'zod';

export const createShiftTemplateSchema = z.object({
  organizationId: z.string().uuid(),
  name: z.string().min(1, 'Shift name is required'),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Invalid time format (HH:mm)'),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Invalid time format (HH:mm)'),
  gracePeriod: z.number().min(0),
  lunchDuration: z.number().min(0)
});

export const createRosterSchema = z.object({
  organizationId: z.string().uuid(),
  shiftTemplateId: z.string().uuid(),
  employeeId: z.string().uuid(),
  date: z.coerce.date(),
  status: z.enum(['SCHEDULED', 'COMPLETED', 'ABSENT', 'CANCELLED'])
});
