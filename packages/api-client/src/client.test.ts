import { describe, expect, it, vi } from 'vitest';
import { ApiError, createApiClient } from './client.js';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('createApiClient', () => {
  it('joins the base URL and path and sends cookies', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { data: { ok: true } }));
    const client = createApiClient({ baseUrl: 'http://localhost:4000/api/v1/', fetch: fetchMock });

    await expect(client.request('/health')).resolves.toEqual({ data: { ok: true } });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:4000/api/v1/health');
    expect(init.credentials).toBe('include');
  });

  it('turns the API error shape into an ApiError', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(400, {
        statusCode: 400,
        message: 'Some details need fixing.',
        errors: [{ path: 'limit', message: 'Show between 1 and 100 rows per page.' }],
      }),
    );
    const client = createApiClient({ baseUrl: 'http://api.test/api/v1', fetch: fetchMock });

    const error = await client.request('/youth?limit=500').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ statusCode: 400, message: 'Some details need fixing.' });
    expect((error as ApiError).errors?.[0]?.path).toBe('limit');
  });

  it('reports a network failure plainly', async () => {
    const client = createApiClient({
      baseUrl: 'http://api.test/api/v1',
      fetch: vi.fn().mockRejectedValue(new TypeError('fetch failed')),
    });
    await expect(client.request('/health')).rejects.toMatchObject({ statusCode: 0 });
  });
});
