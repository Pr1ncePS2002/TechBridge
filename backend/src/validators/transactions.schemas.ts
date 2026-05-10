import { z } from 'zod';

// Decimal-safe money input. Accepts numbers or numeric strings; rejects
// negative or absurd values. amount is stored as Decimal(12,2), so the
// schema enforces no more than 2 decimal places to match.
//
// Critical: do NOT validate decimal places via `n * 100` math. IEEE-754
// makes `0.07 * 100 === 7.000000000000001` and `1.1 * 100 === 110.0000…1`,
// so a Math.round equality check falsely rejects valid 2dp money. We
// validate against the canonical string representation instead — JS's
// Number→String uses shortest round-trip, so 1.1 → "1.1" exactly.
//
// Output is the normalized string, fed straight into `new Prisma.Decimal(...)`
// in the service. That keeps the user's intent lossless from edge to DB.
const amountSchema = z
  .union([z.number(), z.string()])
  .transform((v, ctx): string => {
    const str = (typeof v === 'number' ? String(v) : v).trim();

    // Plain decimal, optional fractional part of 1–2 digits. Rejects
    // scientific notation, signs, commas, and >2dp inputs in one shot.
    if (!/^\d+(\.\d{1,2})?$/.test(str)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'amount must be a positive number with up to 2 decimal places',
      });
      return z.NEVER;
    }

    const n = Number(str);
    if (!Number.isFinite(n) || n <= 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'amount must be > 0' });
      return z.NEVER;
    }
    if (n > 9_999_999_999.99) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'amount exceeds max' });
      return z.NEVER;
    }

    return str;
  });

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
//
// `userId` here is *only* honoured for ADMIN actors — the service layer
// ignores it for everyone else, which keeps the validator simple and
// makes the cross-tenant gate a single point of truth in
// transactions.service.targetUserFor().
export const listTransactionsSchema = z.object({
  query: z.object({
    cursor: z.string().optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    type: transactionTypeEnum.optional(),
    categoryId: z.string().optional(),
    search: z.string().max(120).optional(),
    from: isoDate.optional(),
    to: isoDate.optional(),
    userId: z.string().min(1).optional(),
  }),
});

export const idParamSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
});

export type CreateTransactionInput = z.infer<typeof createTransactionSchema>['body'];
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>['body'];
export type ListTransactionsQuery = z.infer<typeof listTransactionsSchema>['query'];
