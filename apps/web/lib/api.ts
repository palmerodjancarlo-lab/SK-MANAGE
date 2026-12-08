'use client';

import { adminApi, publicApi, workspaceApi } from '@esk/api-client';
import { api } from './session';

/**
 * The one API client of the web app, with the signed-in session's token
 * (lib/session.ts), and the endpoint groups built on it.
 */
export { api, auth } from './session';

/** The signed-in official's own workspace (`/workspace/*`). */
export const workspace = workspaceApi(api);
/** Super and municipal administrators (`/admin/*`). */
export const admin = adminApi(api);
/** No sign-in needed: PSGC pickers and the request to open a workspace. */
export const publicData = publicApi(api);
