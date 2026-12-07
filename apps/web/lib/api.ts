import { createApiClient } from '@esk/api-client';

/**
 * The one API client of the web app. Components use hooks from @esk/api-client with it.
 * Requests go to this origin and Next.js forwards them to the API (next.config.ts),
 * so the refresh cookie is first-party.
 */
export const api = createApiClient({ baseUrl: '/api/v1' });
