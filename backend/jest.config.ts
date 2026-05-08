import type { Config } from 'jest';

// Tests run sequentially (--runInBand). Each test file owns the user(s)
// it creates and cleans up after itself, so cross-file races aren't a
// risk — but parallelism would still hammer a single dev Postgres.
const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  rootDir: 'src',
  testMatch: ['**/__tests__/**/*.test.ts'],
  setupFilesAfterEach: [],
  setupFiles: ['<rootDir>/__tests__/env.ts'],
  // long-ish — bcrypt + DB roundtrips on a cold connection eat the default
  testTimeout: 20_000,
  maxWorkers: 1,
};

export default config;
