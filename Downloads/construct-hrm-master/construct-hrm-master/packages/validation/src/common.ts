import { z } from 'zod';

export const dateRangeSchema = z.object({
  startDate: z.coerce.date(),
  endDate: z.coerce.date()
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10)
});

export const indianPhoneSchema = z.string().regex(/^[6-9][0-9]{9}$/, 'Invalid Indian phone number format');
export const panNumberSchema = z.string().regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'Invalid PAN number format');
export const aadharNumberSchema = z.string().regex(/^[2-9][0-9]{11}$/, 'Invalid Aadhar number format');
export const ifscCodeSchema = z.string().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Invalid IFSC code format');
