import type { NextConfig } from 'next';

/**
 * The API, reached through this app's origin: the browser calls /api/v1/* here and
 * Next.js forwards it, so the refresh cookie is first-party (PROJECT_PLAN.md §10).
 * Set API_PROXY_URL on Vercel to the Render URL.
 */
const apiOrigin = (process.env.API_PROXY_URL ?? 'http://localhost:4000').replace(/\/+$/, '');

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      { source: '/api/v1/:path*', destination: `${apiOrigin}/api/v1/:path*` },
      { source: '/api/docs', destination: `${apiOrigin}/api/docs` },
      { source: '/api/docs/:path*', destination: `${apiOrigin}/api/docs/:path*` },
    ];
  },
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
