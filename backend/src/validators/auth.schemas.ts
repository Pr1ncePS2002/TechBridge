import { z } from 'zod';

// register: explicit length floors and a complexity hint. Not the strictest
// rule on the planet, but enough that "password" and "12345678" are out.
export const registerSchema = z.object({
  body: z.object({
    email: z.string().email().max(254),
    password: z
      .string()
      .min(8, 'must be at least 8 characters')
      .max(128, 'must be 128 characters or fewer')
      .regex(/[A-Za-z]/, 'must include a letter')
      .regex(/\d/, 'must include a digit'),
    name: z.string().min(1).max(80),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().email().max(254),
    password: z.string().min(1).max(128),
  }),
});

export type RegisterInput = z.infer<typeof registerSchema>['body'];
export type LoginInput = z.infer<typeof loginSchema>['body'];
