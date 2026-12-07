/**
 * pnpm db:test-reset [--init]
 *
 * Empties the database in TEST_DATABASE_URL (the Neon `test` branch), applies every
 * migration and loads the Marinduque locations. The API's integration tests
 * (`pnpm test:int`) run this before each run.
 *
 * Safety, because this deletes everything in the target database:
 * - TEST_DATABASE_URL must point at a different database than DATABASE_URL and
 *   DIRECT_URL (the dev branch).
 * - A database is reset only if it carries the test marker (schema `esk_test`), which
 *   this script leaves behind. A database that has tables but no marker is refused:
 *   it may be dev or production pasted by mistake. For the first run on a new test
 *   branch that was copied with data, pass `--init` once.
 */
/* eslint-disable no-console -- a command-line script reports to the terminal. */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { config as loadEnv } from 'dotenv';
import { createPrismaClient } from '../src/client.js';
import { importLocations } from './locations.js';
import { marinduqueSample } from './marinduque-sample.js';

loadEnv({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true });

/** Host (without Neon's `-pooler`), port and database name: what makes two URLs the same database. */
export function databaseIdentity(url: string): string {
  const u = new URL(url);
  const host = u.hostname.toLowerCase().replace('-pooler.', '.');
  return `${host}:${u.port || '5432'}/${u.pathname.replace(/^\//, '') || 'postgres'}`;
}

/** The reason the test URL must not be used, or null when it is safe to reset. */
export function refuseTarget(testUrl: string | undefined, devUrls: Array<string | undefined>) {
  if (!testUrl) return 'TEST_DATABASE_URL is not set. See README.md › Integration tests.';
  let target: string;
  try {
    target = databaseIdentity(testUrl);
  } catch {
    return 'TEST_DATABASE_URL is not a valid connection string.';
  }
  for (const url of devUrls) {
    if (!url) continue;
    try {
      if (databaseIdentity(url) === target)
        return 'TEST_DATABASE_URL points at the same database as DATABASE_URL or DIRECT_URL. Use the Neon `test` branch.';
    } catch {
      // An invalid dev URL cannot be the same database.
    }
  }
  return null;
}

async function main() {
  const testUrl = process.env.TEST_DATABASE_URL;
  const refusal = refuseTarget(testUrl, [process.env.DATABASE_URL, process.env.DIRECT_URL]);
  if (refusal || !testUrl) throw new Error(refusal ?? 'TEST_DATABASE_URL is not set.');
  const init = process.argv.includes('--init');

  const prisma = createPrismaClient({ connectionString: testUrl });
  try {
    const [counted] = await prisma.$queryRawUnsafe<Array<{ tables: number }>>(
      `SELECT count(*)::int AS tables FROM information_schema.tables WHERE table_schema = 'public'`,
    );
    const [marker] = await prisma.$queryRawUnsafe<Array<{ marked: boolean }>>(
      `SELECT to_regclass('esk_test.marker') IS NOT NULL AS marked`,
    );
    if ((counted?.tables ?? 0) > 0 && !marker?.marked && !init) {
      throw new Error(
        'The database in TEST_DATABASE_URL has tables but was never reset for tests. ' +
          'It may be the dev or production branch. If it really is the Neon `test` branch, ' +
          'run `pnpm db:test-reset --init` once.',
      );
    }

    console.log(`Resetting the test database (${databaseIdentity(testUrl)})...`);
    await prisma.$executeRawUnsafe('DROP SCHEMA IF EXISTS public CASCADE');
    await prisma.$executeRawUnsafe('CREATE SCHEMA public');
    await prisma.$executeRawUnsafe('CREATE SCHEMA IF NOT EXISTS esk_test');
    await prisma.$executeRawUnsafe(
      'CREATE TABLE IF NOT EXISTS esk_test.marker (id int PRIMARY KEY, reset_at timestamptz NOT NULL)',
    );
    await prisma.$executeRawUnsafe(
      'INSERT INTO esk_test.marker (id, reset_at) VALUES (1, now()) ON CONFLICT (id) DO UPDATE SET reset_at = now()',
    );
  } finally {
    await prisma.$disconnect();
  }

  // prisma.config.ts reads DIRECT_URL; dotenv never overrides variables already set.
  const migrate = spawnSync('pnpm exec prisma migrate deploy', {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { ...process.env, DIRECT_URL: testUrl, DATABASE_URL: testUrl },
    stdio: 'inherit',
    shell: true,
  });
  if (migrate.status !== 0) throw new Error('prisma migrate deploy failed.');

  const seeded = createPrismaClient({ connectionString: testUrl });
  try {
    await importLocations(seeded, marinduqueSample);
    console.log(`Test database ready: ${marinduqueSample.barangays.length} barangays loaded.`);
  } finally {
    await seeded.$disconnect();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
