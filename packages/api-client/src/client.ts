import type { ApiErrorBody } from '@esk/types';

/** An error response from the API, carrying its `{ statusCode, message, errors? }` body. */
export class ApiError extends Error {
  readonly statusCode: number;
  readonly errors: ApiErrorBody['errors'];

  constructor(body: ApiErrorBody) {
    super(body.message);
    this.name = 'ApiError';
    this.statusCode = body.statusCode;
    this.errors = body.errors;
  }
}

export interface ApiClientOptions {
  /** API base URL including `/api/v1`. The web app uses its own origin: `/api/v1`. */
  baseUrl: string;
  /** For tests; defaults to the global `fetch`. */
  fetch?: typeof fetch;
  /** The current access token, sent as `Authorization: Bearer`. */
  getAccessToken?: () => string | null;
  /**
   * Called when a request is refused with 401: returns a new access token (from the
   * refresh cookie) or null. The request is then sent once more with it.
   */
  refreshAccessToken?: () => Promise<string | null>;
}

export interface ApiClient {
  request<T>(path: string, init?: RequestInit): Promise<T>;
}

/** Sign-in endpoints answer 401 for wrong details; refreshing would not help. */
const NO_REFRESH = /^\/auth\/(login|refresh|logout|password\/(forgot|reset)|invites\/)/;

function isErrorBody(value: unknown): value is ApiErrorBody {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as ApiErrorBody).statusCode === 'number' &&
    typeof (value as ApiErrorBody).message === 'string'
  );
}

export function createApiClient({
  baseUrl,
  fetch: fetchImpl = fetch,
  getAccessToken,
  refreshAccessToken,
}: ApiClientOptions): ApiClient {
  const base = baseUrl.replace(/\/+$/, '');

  async function send(path: string, init: RequestInit, token: string | null): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set('Accept', 'application/json');
    if (init.body !== undefined && !(init.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }
    if (token) headers.set('Authorization', `Bearer ${token}`);
    try {
      return await fetchImpl(`${base}${path}`, {
        ...init,
        headers,
        // The refresh token is an httpOnly cookie (PROJECT_PLAN.md §2).
        credentials: 'include',
      });
    } catch {
      throw new ApiError({
        statusCode: 0,
        message: 'Cannot reach the server. Check your connection.',
      });
    }
  }

  return {
    async request<T>(rawPath: string, init: RequestInit = {}): Promise<T> {
      const path = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
      let response = await send(path, init, getAccessToken?.() ?? null);
      if (response.status === 401 && refreshAccessToken && !NO_REFRESH.test(path)) {
        const token = await refreshAccessToken();
        if (token) response = await send(path, init, token);
      }

      const text = await response.text();
      let body: unknown;
      try {
        body = text ? JSON.parse(text) : undefined;
      } catch {
        body = undefined;
      }

      if (!response.ok) {
        throw new ApiError(
          isErrorBody(body)
            ? body
            : { statusCode: response.status, message: response.statusText || 'Request failed.' },
        );
      }
      return body as T;
    },
  };
}
