import { fileURLToPath } from 'node:url';
import { z } from 'zod';

/** The repo-root `.env` (PROJECT_PLAN.md §10). Same depth from src/ and dist/. */
export const ROOT_ENV_FILE = fileURLToPath(new URL('../../../../.env', import.meta.url));

const postgresUrl = z.url({
  protocol: /^postgres(ql)?$/,
  error: 'must be a PostgreSQL connection string',
});

/** Environment variables of the API. Keep `.env.example` in step. */
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: postgresUrl,
  /** Web origins allowed by CORS; several may be separated by commas. */
  WEB_URL: z
    .string()
    .default('http://localhost:3001')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim().replace(/\/+$/, ''))
        .filter(Boolean),
    ),
  // Required from Phase 2 (auth).
  JWT_SECRET: z.string().min(32).optional(),
  JWT_REFRESH_SECRET: z.string().min(32).optional(),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Validates the environment at start-up. The error names the variables that
 * are wrong and never repeats their values, which may be secrets.
 */
export function validateEnv(raw: Record<string, unknown>): Env {
  // `KEY=` in .env arrives as an empty string; treat it as not set.
  const present = Object.fromEntries(Object.entries(raw).filter(([, value]) => value !== ''));
  const result = envSchema.safeParse(present);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment variables:\n${problems}`);
  }
  return result.data;
}
