import { z } from 'zod';

const yearField = z.coerce.number().int().min(2000).max(2100).optional();
const monthField = z.coerce.number().int().min(1).max(12).optional();

export const periodSchema = z.object({
  query: z.object({
    year: yearField,
    month: monthField,
  }),
});

export const yearSchema = z.object({
  query: z.object({
    year: yearField,
  }),
});
