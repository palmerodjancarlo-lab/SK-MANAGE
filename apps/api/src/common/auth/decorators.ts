import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { PermissionKey } from '@esk/permissions';
import type { Request } from 'express';
import type { AuthUser, ClientInfo } from './auth-user.js';

export const ACCESS_KEY = 'esk:access';

/**
 * Every route declares who may call it; a route without one of these is refused
 * (PermissionsGuard). Put it on the controller or the handler.
 */
export type AccessRule =
  { kind: 'public' } | { kind: 'signed-in' } | { kind: 'permission'; key: PermissionKey };

/** No sign-in needed. */
export const Public = () => SetMetadata<string, AccessRule>(ACCESS_KEY, { kind: 'public' });

/** Any signed-in account, whatever its role (e.g. "my account" routes). */
export const SignedIn = () => SetMetadata<string, AccessRule>(ACCESS_KEY, { kind: 'signed-in' });

/**
 * Roles holding this key in the permission map (packages/permissions). Record
 * conditions (ownership, state, separation of duties) are checked in the service
 * with `can()`.
 */
export const Permission = (key: PermissionKey) =>
  SetMetadata<string, AccessRule>(ACCESS_KEY, { kind: 'permission', key });

/** The signed-in user. Only on routes that are not @Public(). */
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  const user = ctx.switchToHttp().getRequest<Request>().user;
  if (!user) throw new Error('@CurrentUser() used on a route without a signed-in user.');
  return user;
});

/** IP and browser of the caller, for sessions and Audit Logs. */
export const Client = createParamDecorator((_: unknown, ctx: ExecutionContext): ClientInfo => {
  const req = ctx.switchToHttp().getRequest<Request>();
  const userAgent = req.headers['user-agent'];
  return { ip: req.ip ?? null, userAgent: userAgent ? userAgent.slice(0, 300) : null };
});
