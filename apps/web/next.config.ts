import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import type { NextConfig } from 'next';

/**
 * Local development keeps one `.env`, at the repo root (PROJECT_PLAN.md §10). The web
 * app needs only these two from it, for proxy.ts; anything already set wins. On Vercel
 * they come from the project settings.
 */
const ROOT_ENV_KEYS = ['API_PROXY_URL', 'PROXY_SHARED_SECRET'] as const;
const rootEnvFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (process.env.NODE_ENV !== 'production' && existsSync(rootEnvFile)) {
  const rootEnv = parseEnv(readFileSync(rootEnvFile, 'utf8'));
  for (const key of ROOT_ENV_KEYS) {
    const value = rootEnv[key];
    if (value && !process.env[key]) process.env[key] = value;
  }
}

/** The API is forwarded by proxy.ts (with the shared secret), not by rewrites here. */
const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
