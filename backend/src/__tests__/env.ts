// Loaded before src/config/env.ts at test boot so the zod schema sees
// the right values regardless of how the dev shell was set up.
process.env.NODE_ENV = 'test';
// supertest mounts the app in-process and never binds to PORT, so the value
// is just there to satisfy the env schema. Real Railway prod injects its own.
process.env.PORT = process.env.PORT ?? '8080';
process.env.DATABASE_URL =
  process.env.DATABASE_URL ?? 'postgresql://tb_user:tb_password@localhost:5432/tb_finance?schema=public';
process.env.REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';
process.env.JWT_ACCESS_SECRET =
  'test_access_secret_at_least_32_chars_long_xxxxxxxxxxxxxxxxxxxx';
process.env.JWT_REFRESH_SECRET =
  'test_refresh_secret_at_least_32_chars_long_xxxxxxxxxxxxxxxxxxx';
process.env.JWT_ACCESS_TTL = '15m';
process.env.JWT_REFRESH_TTL = '7d';
// keep bcrypt fast in tests — security tradeoff doesn't apply here
process.env.BCRYPT_COST = '10';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173';
process.env.LOG_LEVEL = 'silent';
