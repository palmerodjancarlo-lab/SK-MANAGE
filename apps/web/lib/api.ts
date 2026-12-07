import { createApiClient } from '@esk/api-client';

/** The one API client of the web app. Components use hooks from @esk/api-client with it. */
export const api = createApiClient({
  baseUrl: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1',
});
