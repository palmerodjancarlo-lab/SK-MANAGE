export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_DAYS = 7;
/**
 * A replaced refresh token seen again within this window is the same browser (a second
 * tab refreshing, or a page left before the new cookie arrived): it is replaced again.
 * Later, it counts as copied and the whole sign-in is revoked.
 */
export const REFRESH_REUSE_GRACE_MS = 30_000;

export const LOCKOUT_THRESHOLD = 5;
export const LOCKOUT_MINUTES = 15;

export const CODE_MAX_ATTEMPTS = 5;
export const CODE_RESEND_SECONDS = 60;
export const CODE_TTL_MINUTES = { VERIFY_EMAIL: 15, RESET_PASSWORD: 15, CHANGE_EMAIL: 10 } as const;

export const BCRYPT_COST = 12;

export const REFRESH_COOKIE = 'esk_refresh';
/** The cookie only travels to the auth routes. */
export const REFRESH_COOKIE_PATH = '/api/v1/auth';
