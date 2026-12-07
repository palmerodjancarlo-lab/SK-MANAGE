import { NextResponse, type NextRequest } from 'next/server';

/**
 * Forwards the API through this app's origin: the browser calls /api/v1/* here, so the
 * refresh cookie is first-party (PROJECT_PLAN.md §10). Every forwarded request carries
 * PROXY_SHARED_SECRET, and the API refuses requests without it, so nobody can skip this
 * app and call the Render URL directly. The secret stays on the server: it is not a
 * NEXT_PUBLIC_ variable and never reaches the browser.
 */
export const PROXY_SECRET_HEADER = 'x-esk-proxy-secret';

export function apiOrigin(): string {
  return (process.env.API_PROXY_URL ?? 'http://localhost:4000').replace(/\/+$/, '');
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const headers = new Headers(request.headers);
  // A value sent by the browser is never passed on.
  headers.delete(PROXY_SECRET_HEADER);
  const secret = process.env.PROXY_SHARED_SECRET;
  if (secret) headers.set(PROXY_SECRET_HEADER, secret);
  return NextResponse.rewrite(new URL(`${pathname}${search}`, apiOrigin()), {
    request: { headers },
  });
}

export const config = {
  matcher: ['/api/v1/:path*', '/api/docs', '/api/docs/:path*'],
};
