import { fileURLToPath } from 'node:url';
import { z } from 'zod';

/** The repo-root `.env` (PROJECT_PLAN.md §10). Same depth from src/ and dist/. */
export const ROOT_ENV_FILE = fileURLToPath(new URL('../../../../.env', import.meta.url));

const postgresUrl = z.url({
  protocol: /^postgres(ql)?$/,
  error: 'must be a PostgreSQL connection string',
});

/** Environment variables of the API. Keep `.env.example` in step. */
export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: postgresUrl,
    /** Web origins allowed by CORS; several may be separated by commas. The first is used in email links. */
    WEB_URL: z
      .string()
      .default('http://localhost:3001')
      .transform((value) =>
        value
          .split(',')
          .map((origin) => origin.trim().replace(/\/+$/, ''))
          .filter(Boolean),
      ),
    /** Proxies in front of the API (Render = 1; Vercel rewrite + Render = 2). For client IPs. */
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),
    /**
     * Shared with the web app, which adds it to every request it forwards
     * (x-esk-proxy-secret). When set, the API refuses requests without it, except
     * /api/v1/health. Required in production; unset locally means not checked.
     */
    PROXY_SHARED_SECRET: z.string().min(32).optional(),
    /** Signs access tokens. Required in production; a random one is used per run otherwise. */
    JWT_SECRET: z.string().min(32).optional(),
    /** Keys the hashes of refresh tokens, one-time codes and invite links. Same rule. */
    JWT_REFRESH_SECRET: z.string().min(32).optional(),
    /** `console` prints emails to the API log; `brevo` sends them. Defaults: brevo in production. */
    EMAIL_PROVIDER: z.enum(['console', 'brevo']).optional(),
    EMAIL_API_KEY: z.string().min(1).optional(),
    EMAIL_FROM: z.email().optional(),
    EMAIL_FROM_NAME: z.string().min(1).default('e-SK Manage'),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production') {
      for (const key of ['JWT_SECRET', 'JWT_REFRESH_SECRET', 'PROXY_SHARED_SECRET'] as const) {
        if (!env[key])
          ctx.addIssue({ code: 'custom', path: [key], message: 'is required in production' });
      }
    }
    if (env.JWT_SECRET && env.JWT_SECRET === env.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_REFRESH_SECRET'],
        message: 'must differ from JWT_SECRET',
      });
    }
    const provider = env.EMAIL_PROVIDER ?? (env.NODE_ENV === 'production' ? 'brevo' : 'console');
    if (provider === 'brevo') {
      for (const key of ['EMAIL_API_KEY', 'EMAIL_FROM'] as const) {
        if (!env[key])
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: 'is required to send email with Brevo',
          });
      }
    }
  })
  .transform((env) => ({
    ...env,
    EMAIL_PROVIDER: env.EMAIL_PROVIDER ?? (env.NODE_ENV === 'production' ? 'brevo' : 'console'),
  }));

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
