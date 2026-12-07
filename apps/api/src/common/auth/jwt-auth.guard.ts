import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { MESSAGES } from '@esk/validation';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AccessTokenClaims, AuthUser } from './auth-user.js';
import { ACCESS_KEY, type AccessRule } from './decorators.js';
import { accountProblem } from './account-checks.js';

/**
 * Global guard: every route needs a valid access token unless it is @Public().
 * The account is re-read on each request, so a deactivation, archive, password
 * change or suspended workspace takes effect at once (PROJECT_PLAN.md §5.1).
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const rule = this.reflector.getAllAndOverride<AccessRule | undefined>(ACCESS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (rule?.kind === 'public') return true;

    const req = context.switchToHttp().getRequest<Request>();
    const token = bearerToken(req);
    if (!token) throw new UnauthorizedException(MESSAGES.common.unauthorized);

    let claims: AccessTokenClaims;
    try {
      claims = await this.jwt.verifyAsync<AccessTokenClaims>(token);
    } catch {
      throw new UnauthorizedException(MESSAGES.auth.sessionExpired);
    }

    const user = await this.prisma.user.findUnique({
      where: { id: claims.sub },
      select: {
        id: true,
        email: true,
        role: true,
        barangayId: true,
        municipalityId: true,
        isActive: true,
        archivedAt: true,
        passwordChangedAt: true,
        barangay: { select: { workspaceStatus: true } },
      },
    });
    if (!user) throw new UnauthorizedException(MESSAGES.auth.sessionExpired);

    if (
      user.passwordChangedAt &&
      claims.iat < Math.floor(user.passwordChangedAt.getTime() / 1000)
    ) {
      throw new UnauthorizedException(MESSAGES.auth.passwordChanged);
    }
    const problem = accountProblem(user);
    if (problem === 'deactivated') throw new UnauthorizedException(MESSAGES.auth.deactivated);
    if (problem === 'workspace') throw new ForbiddenException(MESSAGES.auth.workspaceNotActive);

    const authUser: AuthUser = {
      id: user.id,
      email: user.email,
      role: user.role,
      barangayId: user.barangayId,
      municipalityId: user.municipalityId,
    };
    req.user = authUser;
    return true;
  }
}

function bearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header) return null;
  const [scheme, value] = header.split(' ');
  return scheme?.toLowerCase() === 'bearer' && value ? value : null;
}
