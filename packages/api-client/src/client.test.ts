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

  it('sends the access token, refreshes once on 401 and retries', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(401, { statusCode: 401, message: 'Please sign in.' }))
      .mockResolvedValueOnce(jsonResponse(200, { data: { id: 'u1' } }));
    const refresh = vi.fn().mockResolvedValue('new-token');
    const client = createApiClient({
      baseUrl: '/api/v1',
      fetch: fetchMock,
      getAccessToken: () => 'old-token',
      refreshAccessToken: refresh,
    });

    await expect(client.request('/auth/me')).resolves.toEqual({ data: { id: 'u1' } });
    const auth = (call: number) =>
      new Headers((fetchMock.mock.calls[call] as [string, RequestInit])[1].headers).get(
        'Authorization',
      );
    expect(auth(0)).toBe('Bearer old-token');
    expect(auth(1)).toBe('Bearer new-token');
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('does not refresh for sign-in endpoints or when no new token comes', async () => {
    const refused = () => jsonResponse(401, { statusCode: 401, message: 'Wrong password.' });
    const fetchMock = vi.fn().mockImplementation(async () => refused());
    const refresh = vi.fn().mockResolvedValue(null);
    const client = createApiClient({
      baseUrl: '/api/v1',
      fetch: fetchMock,
      refreshAccessToken: refresh,
    });

    await expect(
      client.request('/auth/login', { method: 'POST', body: '{}' }),
    ).rejects.toMatchObject({
      statusCode: 401,
    });
    expect(refresh).not.toHaveBeenCalled();
    await expect(client.request('/workspace/users')).rejects.toMatchObject({ statusCode: 401 });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('downloads a file with the access token, and reports refusals as ApiError', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(new Uint8Array([37, 80, 68, 70]), {
          status: 200,
          headers: { 'Content-Type': 'application/pdf' },
        }),
      )
      .mockResolvedValueOnce(jsonResponse(403, { statusCode: 403, message: 'Not yours.' }));
    const client = createApiClient({
      baseUrl: '/api/v1',
      fetch: fetchMock,
      getAccessToken: () => 'token',
    });

    const file = await client.blob('/admin/onboarding/r1/proof');
    expect(file.type).toBe('application/pdf');
    expect(file.size).toBe(4);
    const init = (fetchMock.mock.calls[0] as [string, RequestInit])[1];
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer token');

    await expect(client.blob('/admin/onboarding/r2/proof')).rejects.toMatchObject({
      statusCode: 403,
      message: 'Not yours.',
    });
  });
});
