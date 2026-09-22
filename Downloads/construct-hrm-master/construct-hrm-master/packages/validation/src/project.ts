import { z } from 'zod';

export const createProjectSchema = z.object({
  organizationId: z.string().uuid(),
  name: z.string().min(1, 'Project name is required'),
  code: z.string().min(1, 'Project code is required'),
  status: z.enum(['PLANNING', 'ACTIVE', 'COMPLETED', 'ON_HOLD']),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional()
});

export const updateProjectSchema = createProjectSchema.partial().extend({
  id: z.string().uuid()
});
