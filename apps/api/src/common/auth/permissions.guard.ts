import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { roleMay } from '@esk/permissions';
import { MESSAGES } from '@esk/validation';
import type { Request } from 'express';
import { ACCESS_KEY, type AccessRule } from './decorators.js';

/**
 * Global guard, after JwtAuthGuard. Refuses by default: a route must say it is
 * @Public(), @SignedIn() or needs a @Permission(key) from the permission map.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  private readonly logger = new Logger('PermissionsGuard');

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const rule = this.reflector.getAllAndOverride<AccessRule | undefined>(ACCESS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (rule?.kind === 'public') return true;

    const user = context.switchToHttp().getRequest<Request>().user;
    if (rule?.kind === 'signed-in' && user) return true;
    if (rule?.kind === 'permission' && user && roleMay(user.role, rule.key)) return true;

    if (!rule) {
      this.logger.error(
        `${context.getClass().name}.${context.getHandler().name} has no @Public(), @SignedIn() or @Permission(): refused.`,
      );
    }
    throw new ForbiddenException(MESSAGES.common.forbidden);
  }
}
