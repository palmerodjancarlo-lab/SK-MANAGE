import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { defineConfig } from 'vitest/config';

/**
 * Integration tests: the real API against a real PostgreSQL database, the Neon `test`
 * branch in TEST_DATABASE_URL. `pnpm test:int` empties that database first
 * (packages/db/seed/test-reset.ts, which refuses the dev database). Never part of
 * `pnpm test`.
 */
const rootEnvFile = fileURLToPath(new URL('../../.env', import.meta.url));
const fromFile = existsSync(rootEnvFile) ? parseEnv(readFileSync(rootEnvFile, 'utf8')) : {};
const testDatabaseUrl = process.env.TEST_DATABASE_URL || fromFile.TEST_DATABASE_URL;
if (!testDatabaseUrl) {
  throw new Error(
    'TEST_DATABASE_URL is not set. Create the Neon `test` branch and add its URL to .env ' +
      '(README.md › Integration tests).',
  );
}
// For the reset in global-setup.ts, which runs in this process.
process.env.TEST_DATABASE_URL = testDatabaseUrl;

export default defineConfig({
  test: {
    globals: true,
    include: ['test/int/**/*.int-spec.ts'],
    globalSetup: ['test/int/global-setup.ts'],
    pool: 'threads',
    // One database for every file: run them one after another.
    fileParallelism: false,
    hookTimeout: 120_000,
    testTimeout: 60_000,
    // Runtime variables win over .env in @nestjs/config, so the API uses the test
    // database even though .env points DATABASE_URL at the dev branch.
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDatabaseUrl,
      TEST_DATABASE_URL: testDatabaseUrl,
      WEB_URL: 'http://localhost:3001',
      // Empty wins over .env and means "not set": requests need no proxy header.
      PROXY_SHARED_SECRET: '',
      EMAIL_PROVIDER: 'console',
    },
  },
});
