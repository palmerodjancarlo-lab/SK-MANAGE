/**
 * `pnpm check`: lint, typecheck, test and build everything.
 *
 * While `pnpm dev` runs, its watchers already keep the shared packages' `dist` and
 * the Prisma client up to date, and the API watcher restarts whenever those files
 * are written. So when the dev servers are up, the check runs only the checking
 * tasks (`--only`): it never rewrites a file a dev server is using. The API compiles
 * to `apps/api/.check/`, and `next build` writes `.next`, never `next dev`'s `.next/dev`.
 *
 * With no dev server running, the full pipeline runs: generate and build the
 * packages first, then check.
 */
import { spawn } from 'node:child_process';
import { connect } from 'node:net';

const DEV_PORTS = [3001, 4000];

const inUse = (port) =>
  new Promise((resolve) => {
    const socket = connect({ port, host: '127.0.0.1' });
    socket.setTimeout(1000);
    const done = (open) => {
      socket.destroy();
      resolve(open);
    };
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });

const turbo = (args, concurrency = 2) =>
  new Promise((resolve) => {
    const child = spawn('turbo', ['run', ...args, `--concurrency=${concurrency}`], {
      stdio: 'inherit',
      shell: true,
    });
    child.on('exit', (code) => resolve(code ?? 1));
  });

const devRunning = (await Promise.all(DEV_PORTS.map(inUse))).some(Boolean);
let code;
if (devRunning) {
  console.log('pnpm dev is running: checking without rebuilding the packages it uses.');
  // `--only` skips dependencies, so keep the order by hand, and test one package at
  // a time: with the dev servers up, Vitest's workers otherwise miss their fixed
  // 60 s start window.
  code = await turbo(['lint', 'typecheck', 'build:check', '--only']);
  if (code === 0) code = await turbo(['test', '--only'], 1);
} else {
  code = await turbo(['lint', 'typecheck', 'test', 'build:check']);
}
process.exit(code);
