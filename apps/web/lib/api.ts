'use client';

import { workspaceApi } from '@esk/api-client';
import { api } from './session';

/**
 * The one API client of the web app, with the signed-in session's token
 * (lib/session.ts), and the endpoint groups built on it.
 */
export { api, auth } from './session';

/** The signed-in official's own workspace (`/workspace/*`). */
export const workspace = workspaceApi(api);
