import { spawnSync } from 'node:child_process';

/** Empties the test database and rebuilds it once per run (packages/db/seed/test-reset.ts). */
export default function setup() {
  // TEST_DATABASE_URL is set by vitest.int.config.ts. One command string, because
  // Node warns about separate arguments passed together with `shell`.
  const result = spawnSync('pnpm --filter @esk/db run test-db:reset', {
    env: { ...process.env },
    stdio: 'inherit',
    shell: true,
  });
  if (result.status !== 0) throw new Error('Could not reset the test database (see above).');
}
