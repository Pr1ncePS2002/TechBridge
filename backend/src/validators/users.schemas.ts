import { z } from 'zod';

export const listUsersSchema = z.object({
  query: z.object({
    search: z.string().max(120).optional(),
    limit: z.coerce.number().int().min(1).max(200).default(50),
  }),
});

export const updateUserSchema = z.object({
  body: z
    .object({
      role: z.enum(['ADMIN', 'USER', 'READ_ONLY']).optional(),
      isActive: z.boolean().optional(),
    })
    .refine((v) => v.role !== undefined || v.isActive !== undefined, {
      message: 'Provide role or isActive',
    }),
  params: z.object({ id: z.string().min(1) }),
});

export type ListUsersQuery = z.infer<typeof listUsersSchema>['query'];
export type UpdateUserInput = z.infer<typeof updateUserSchema>['body'];
