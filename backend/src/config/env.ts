import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

// fail loudly at boot if anything's missing — better than a 500 at request time
const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(8080),

  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),

  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('7d'),
  BCRYPT_COST: z.coerce.number().int().min(10).max(15).default(12),

  // Accept either a single origin or a comma-separated list. Each entry must
  // parse as a URL. We keep the env contract as a single string but expose it
  // to the rest of the app as string[] — the cors() middleware accepts arrays
  // natively (echoes the matching origin back; doesn't grant `*` access).
  FRONTEND_ORIGIN: z
    .string()
    .min(1, 'FRONTEND_ORIGIN is required')
    .transform((s, ctx) => {
      const list = s
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
      if (list.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'FRONTEND_ORIGIN must contain at least one origin',
        });
        return z.NEVER;
      }
      for (const u of list) {
        try {
          // URL constructor is the cheapest, browser-faithful parser
          new URL(u);
        } catch {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Invalid URL "${u}" in FRONTEND_ORIGIN`,
          });
          return z.NEVER;
        }
      }
      return list;
    }),

  // optional — endpoints return 501 when absent rather than blocking boot
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-2.0-flash'),

  // 'silent' is valid in Pino and used by the test setup; keeping it in the
  // enum so tests don't need to monkey-patch the schema
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  // intentionally console.error — logger isn't wired yet at this point
  console.error('Invalid environment configuration:');
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export type Env = typeof env;
