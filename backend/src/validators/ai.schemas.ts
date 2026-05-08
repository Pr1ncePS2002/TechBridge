import { z } from 'zod';

export const chatSchema = z.object({
  body: z.object({
    message: z.string().trim().min(1).max(500),
  }),
});

export type ChatInput = z.infer<typeof chatSchema>['body'];
