import { fileURLToPath } from 'node:url';
import { config as loadEnv } from 'dotenv';
import { defineConfig } from 'prisma/config';

// The developer's `.env` sits at the repo root (PROJECT_PLAN.md §10). On Render the
// variables come from the dashboard; dotenv never overrides variables already set.
loadEnv({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx seed/index.ts',
  },
  datasource: {
    // Migrations use Neon's direct (non-pooled) connection. `prisma generate` needs no URL.
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  },
});
