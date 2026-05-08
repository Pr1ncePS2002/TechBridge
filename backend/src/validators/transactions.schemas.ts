import { z } from 'zod';

// Decimal-safe money input. Accepts numbers or numeric strings; rejects
// negative or absurd values. amount is stored as Decimal(12,2), so the
// schema enforces no more than 2 decimal places to match.
const amountSchema = z
  .union([z.number(), z.string()])
  .transform((v, ctx) => {
    const n = typeof v === 'number' ? v : Number(v);
    if (!Number.isFinite(n)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'amount must be a number' });
      return z.NEVER;
    }
    return n;
  })
  .pipe(
    z
      .number()
      .positive('amount must be > 0')
      .max(9_999_999_999.99, 'amount exceeds max'),
  )
  .refine((n) => Math.round(n * 100) === n * 100, 'max 2 decimal places');

const isoDate = z
  .string()
  .datetime({ offset: true })
  .or(z.string().date())
  .transform((v) => new Date(v));

export const transactionTypeEnum = z.enum(['INCOME', 'EXPENSE']);

export const createTransactionSchema = z.object({
  body: z.object({
    type: transactionTypeEnum,
    amount: amountSchema,
    categoryId: z.string().min(1),
    description: z.string().max(500).optional().default(''),
    currency: z.string().length(3).optional(),
    date: isoDate,
  }),
});

export const updateTransactionSchema = z.object({
  body: z.object({
    type: transactionTypeEnum.optional(),
    amount: amountSchema.optional(),
    categoryId: z.string().min(1).optional(),
    description: z.string().max(500).optional(),
    currency: z.string().length(3).optional(),
    date: isoDate.optional(),
  }),
  params: z.object({ id: z.string().min(1) }),
});

// list filters: cursor-based pagination keeps page reads O(1) on the
// (userId, date desc) index even at 100k+ rows.
export const listTransactionsSchema = z.object({
  query: z.object({
    cursor: z.string().optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    type: transactionTypeEnum.optional(),
    categoryId: z.string().optional(),
    search: z.string().max(120).optional(),
    from: isoDate.optional(),
    to: isoDate.optional(),
  }),
});

export const idParamSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
});

export type CreateTransactionInput = z.infer<typeof createTransactionSchema>['body'];
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>['body'];
export type ListTransactionsQuery = z.infer<typeof listTransactionsSchema>['query'];
