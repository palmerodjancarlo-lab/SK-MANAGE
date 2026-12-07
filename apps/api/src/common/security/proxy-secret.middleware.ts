import { createHash, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { MESSAGES } from '@esk/validation';

/** Header the web app's proxy (apps/web/proxy.ts) adds to every request it forwards. */
export const PROXY_SECRET_HEADER = 'x-esk-proxy-secret';

const digest = (value: string) => createHash('sha256').update(value, 'utf8').digest();

/**
 * Refuses requests that did not come through the web app (PROJECT_PLAN.md §10): only
 * the web app knows PROXY_SHARED_SECRET. Without it, anyone could call the Render URL
 * directly and set their own X-Forwarded-For to dodge per-IP limits.
 *
 * `open` paths (the Render health check) are let through. Both values are hashed
 * first so the comparison takes the same time whatever the length or content.
 */
export function proxySecretMiddleware(secret: string, open: string[]) {
  const expected = digest(secret);
  return (req: Request, res: Response, next: NextFunction): void => {
    if (open.some((path) => req.path === path || req.path.startsWith(`${path}/`))) return next();
    const given = req.get(PROXY_SECRET_HEADER);
    if (typeof given === 'string' && timingSafeEqual(digest(given), expected)) return next();
    res.status(403).json({ statusCode: 403, message: MESSAGES.common.directAccess });
  };
}
