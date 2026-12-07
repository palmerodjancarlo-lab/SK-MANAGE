import { NextRequest } from 'next/server';
import {
  getRewrittenUrl,
  isRewrite,
  unstable_doesMiddlewareMatch,
} from 'next/experimental/testing/server';
import { afterEach, describe, expect, it } from 'vitest';
import { config, PROXY_SECRET_HEADER, proxy } from './proxy';

/** The request headers the proxy passes on (Next encodes them on the response). */
function forwardedHeader(response: Response, name: string): string | null {
  return response.headers.get(`x-middleware-request-${name}`);
}

describe('API proxy', () => {
  afterEach(() => {
    delete process.env.PROXY_SHARED_SECRET;
    delete process.env.API_PROXY_URL;
  });

  it('runs only for the API and its docs', () => {
    const matches = (url: string) => unstable_doesMiddlewareMatch({ config, url });
    expect(matches('/api/v1/auth/me')).toBe(true);
    expect(matches('/api/docs')).toBe(true);
    expect(matches('/api/docs/swagger-ui.css')).toBe(true);
    expect(matches('/')).toBe(false);
    expect(matches('/tokens')).toBe(false);
  });

  it('forwards to API_PROXY_URL with the shared secret, replacing any sent by the browser', () => {
    process.env.API_PROXY_URL = 'https://api.example.test/';
    process.env.PROXY_SHARED_SECRET = 'server-side-secret';
    const response = proxy(
      new NextRequest('https://web.example.test/api/v1/locations/barangays?search=ta', {
        headers: { [PROXY_SECRET_HEADER]: 'sent-by-browser', authorization: 'Bearer x' },
      }),
    );
    expect(isRewrite(response)).toBe(true);
    expect(getRewrittenUrl(response)).toBe(
      'https://api.example.test/api/v1/locations/barangays?search=ta',
    );
    expect(forwardedHeader(response, PROXY_SECRET_HEADER)).toBe('server-side-secret');
    expect(forwardedHeader(response, 'authorization')).toBe('Bearer x');
  });

  it('passes on no secret when none is set', () => {
    const response = proxy(
      new NextRequest('http://localhost:3001/api/v1/health', {
        headers: { [PROXY_SECRET_HEADER]: 'sent-by-browser' },
      }),
    );
    expect(getRewrittenUrl(response)).toBe('http://localhost:4000/api/v1/health');
    expect(forwardedHeader(response, PROXY_SECRET_HEADER)).toBeNull();
  });
});
