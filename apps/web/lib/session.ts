'use client';

import { ApiError, authApi, createApiClient } from '@esk/api-client';
import type { Me, Role, Session } from '@esk/types';
import { useSyncExternalStore } from 'react';

/**
 * The browser's sign-in state (PROJECT_PLAN.md §5.1).
 *
 * - The access token (15 minutes) lives only in memory, never in localStorage.
 * - The refresh token is an httpOnly cookie scoped to /api/v1/auth; JavaScript never
 *   sees it. On page load, and whenever the API answers 401, one call to
 *   /auth/refresh gets a new access token (and rotates the cookie).
 */
export type SessionState =
  { status: 'loading' } | { status: 'signed-out' } | { status: 'signed-in'; user: Me };

let accessToken: string | null = null;
let state: SessionState = { status: 'loading' };
let refreshing: Promise<string | null> | null = null;
let restored = false;
const listeners = new Set<() => void>();

function publish(next: SessionState) {
  state = next;
  for (const listener of listeners) listener();
}

/** The web app's one API client; requests go to this origin (proxy.ts forwards them). */
export const api = createApiClient({
  baseUrl: '/api/v1',
  getAccessToken: () => accessToken,
  refreshAccessToken: () => refreshSession(),
});
export const auth = authApi(api);

export function startSession(session: Session) {
  accessToken = session.accessToken;
  publish({ status: 'signed-in', user: session.user });
}

/** After the account changed (profile, email): keep the token, show the new details. */
export function updateUser(user: Me) {
  if (state.status === 'signed-in') publish({ status: 'signed-in', user });
}

export function endSession() {
  accessToken = null;
  publish({ status: 'signed-out' });
}

/** Waits before the 2nd and 3rd try of a refresh that got no clear answer. */
export const REFRESH_RETRY_DELAYS_MS = [1_000, 3_000];

/** No answer, or the server failed: the cookie may still be good, so try again. */
const transient = (error: unknown) =>
  error instanceof ApiError && (error.statusCode === 0 || error.statusCode >= 500);

/**
 * A dropped connection or a restarting server must not sign anyone out: only the
 * API's own refusal (401) ends the session. A retry after the cookie was already
 * rotated still works, within the API's reuse grace window.
 */
async function refreshWithRetry() {
  for (let attempt = 0; ; attempt++) {
    try {
      return await auth.refresh();
    } catch (error) {
      const delay = REFRESH_RETRY_DELAYS_MS[attempt];
      if (!transient(error) || delay === undefined) throw error;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

/** One refresh at a time, however many requests were refused at once. */
export function refreshSession(): Promise<string | null> {
  refreshing ??= refreshWithRetry()
    .then(
      (session) => {
        startSession(session);
        return session.accessToken;
      },
      () => {
        endSession();
        return null;
      },
    )
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

export async function signOut() {
  try {
    await auth.logout();
  } finally {
    endSession();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // The first screen that needs the session restores it from the refresh cookie.
  if (!restored) {
    restored = true;
    void refreshSession();
  }
  return () => listeners.delete(listener);
}

const loading: SessionState = { status: 'loading' };

export function useSession(): SessionState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => loading,
  );
}

const SYSTEM_ROLES: Role[] = ['SUPER_ADMIN', 'MUNICIPAL_ADMIN'];

/** Where each kind of account lands after signing in. */
export function homeFor(user: Pick<Me, 'role'>): string {
  if (SYSTEM_ROLES.includes(user.role)) return '/admin';
  if (user.role === 'KK_MEMBER') return '/account';
  return '/dashboard';
}

export const isSystemRole = (role: Role) => SYSTEM_ROLES.includes(role);
