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
  /** API base URL including `/api/v1`, e.g. `NEXT_PUBLIC_API_URL`. */
  baseUrl: string;
  /** For tests; defaults to the global `fetch`. */
  fetch?: typeof fetch;
}

export interface ApiClient {
  request<T>(path: string, init?: RequestInit): Promise<T>;
}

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
}: ApiClientOptions): ApiClient {
  const base = baseUrl.replace(/\/+$/, '');

  return {
    async request<T>(path: string, init: RequestInit = {}): Promise<T> {
      const headers = new Headers(init.headers);
      headers.set('Accept', 'application/json');
      if (init.body !== undefined && !(init.body instanceof FormData)) {
        headers.set('Content-Type', 'application/json');
      }

      let response: Response;
      try {
        response = await fetchImpl(`${base}${path.startsWith('/') ? path : `/${path}`}`, {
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

      const text = await response.text();
      const body: unknown = text ? JSON.parse(text) : undefined;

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
