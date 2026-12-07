/**
 * The one API client of the web app, with the signed-in session's token
 * (lib/session.ts). Components use hooks from @esk/api-client with it.
 */
export { api, auth } from './session';
