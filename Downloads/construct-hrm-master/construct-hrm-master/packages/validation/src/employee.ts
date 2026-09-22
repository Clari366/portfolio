import { z } from 'zod';
import { indianPhoneSchema, panNumberSchema, aadharNumberSchema, ifscCodeSchema } from './common';

export const createEmployeeSchema = z.object({
  organizationId: z.string().uuid(),
  code: z.string().min(1, 'Employee code is required'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  status: z.enum(['ACTIVE', 'INACTIVE', 'TERMINATED']),
  employmentType: z.enum(['DIRECT', 'CONTRACTOR']),
  dailyRate: z.number().min(0).optional(),
  phone: indianPhoneSchema.optional(),
  branchId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
  panNumber: panNumberSchema.optional(),
  aadharNumber: aadharNumberSchema.optional(),
  bankIfscCode: ifscCodeSchema.optional()
});

export const updateEmployeeSchema = createEmployeeSchema.partial().extend({
  id: z.string().uuid()
});
