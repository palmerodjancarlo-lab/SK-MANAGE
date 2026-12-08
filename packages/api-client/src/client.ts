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
  /** A JSON request; resolves to the parsed body. */
  request<T>(path: string, init?: RequestInit): Promise<T>;
  /** A file that needs the access token (e.g. an onboarding proof); resolves to its bytes. */
  blob(path: string): Promise<Blob>;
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

  async function send(
    path: string,
    init: RequestInit,
    token: string | null,
    accept: string,
  ): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set('Accept', accept);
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

  /** Sends once; after a 401, refreshes the access token and sends once more. */
  async function execute(rawPath: string, init: RequestInit, accept: string): Promise<Response> {
    const path = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
    let response = await send(path, init, getAccessToken?.() ?? null, accept);
    if (response.status === 401 && refreshAccessToken && !NO_REFRESH.test(path)) {
      const token = await refreshAccessToken();
      if (token) response = await send(path, init, token, accept);
    }
    return response;
  }

  async function readJson(response: Response): Promise<unknown> {
    const text = await response.text();
    try {
      return text ? JSON.parse(text) : undefined;
    } catch {
      return undefined;
    }
  }

  function failure(response: Response, body: unknown): ApiError {
    return new ApiError(
      isErrorBody(body)
        ? body
        : { statusCode: response.status, message: response.statusText || 'Request failed.' },
    );
  }

  return {
    async request<T>(path: string, init: RequestInit = {}): Promise<T> {
      const response = await execute(path, init, 'application/json');
      const body = await readJson(response);
      if (!response.ok) throw failure(response, body);
      return body as T;
    },

    async blob(path: string): Promise<Blob> {
      const response = await execute(path, {}, '*/*');
      if (!response.ok) throw failure(response, await readJson(response));
      return response.blob();
    },
  };
}
