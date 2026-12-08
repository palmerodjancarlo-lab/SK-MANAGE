import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const user = {
  id: 'u1',
  email: 'maria.santos@example.ph',
  firstName: 'Maria',
  middleName: null,
  lastName: 'Santos',
  suffix: null,
  role: 'SK_CHAIRPERSON',
  contactNumber: null,
  emailVerified: true,
  pendingEmail: null,
  municipality: null,
  barangay: null,
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** A fresh copy of the module, using the stubbed fetch. */
async function load() {
  vi.resetModules();
  return import('./session');
}

describe('session', () => {
  // The first import transforms the whole client; don't count it against one test.
  beforeAll(() => import('./session'), 60_000);

  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('refreshes once for requests refused at the same time, then retries them', async () => {
    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh'))
        return json(200, { data: { accessToken: 'fresh', expiresIn: 900, user } });
      const token = new Headers(init?.headers).get('Authorization');
      return token === 'Bearer fresh'
        ? json(200, { data: [] })
        : json(401, { statusCode: 401, message: 'Please sign in to continue.' });
    });
    const session = await load();

    await Promise.all([
      session.api.request('/workspace/users'),
      session.api.request('/workspace/invites'),
    ]);
    const refreshes = fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/refresh'));
    expect(refreshes).toHaveLength(1);
  });

  it('signs out when the refresh cookie is no longer valid', async () => {
    fetchMock.mockImplementation(async () =>
      json(401, { statusCode: 401, message: 'Please sign in.' }),
    );
    const session = await load();
    await expect(session.refreshSession()).resolves.toBeNull();
    await expect(session.api.request('/workspace/users')).rejects.toMatchObject({
      statusCode: 401,
    });
    const usersCall = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith('/workspace/users'),
    );
    expect(new Headers(usersCall?.[1]?.headers).get('Authorization')).toBeNull();
  });

  it('keeps the session through a dropped connection or a server error', async () => {
    vi.useFakeTimers();
    try {
      let refreshes = 0;
      fetchMock.mockImplementation(async () => {
        refreshes += 1;
        if (refreshes === 1) throw new TypeError('Failed to fetch');
        if (refreshes === 2) return json(502, { statusCode: 502, message: 'Bad gateway' });
        return json(200, { data: { accessToken: 'fresh', expiresIn: 900, user } });
      });
      const session = await load();
      const result = session.refreshSession();
      await vi.runAllTimersAsync();
      await expect(result).resolves.toBe('fresh');
      expect(refreshes).toBe(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not retry a refused refresh: 401 signs out at once', async () => {
    fetchMock.mockImplementation(async () =>
      json(401, { statusCode: 401, message: 'Please sign in.' }),
    );
    const session = await load();
    await expect(session.refreshSession()).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('sends each kind of account to its own home', async () => {
    const { homeFor } = await load();
    expect(homeFor({ role: 'SUPER_ADMIN' })).toBe('/admin');
    expect(homeFor({ role: 'MUNICIPAL_ADMIN' })).toBe('/admin');
    expect(homeFor({ role: 'SK_TREASURER' })).toBe('/dashboard');
    expect(homeFor({ role: 'WORKSPACE_ADMIN' })).toBe('/dashboard');
    expect(homeFor({ role: 'KK_MEMBER' })).toBe('/account');
  });
});
