import { randomBytes, randomUUID } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Role } from '@esk/types';
import type { ClientInfo } from '../../common/auth/auth-user.js';
import { AuditService } from '../../common/audit/audit.service.js';
import { SecretsService } from '../../common/security/secrets.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_REUSE_GRACE_MS,
  REFRESH_TOKEN_TTL_DAYS,
} from './auth.constants.js';

export interface IssuedSession {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  refreshExpiresAt: Date;
}

export type RotateResult =
  | { ok: true; userId: string; session: IssuedSession }
  | { ok: false; reason: 'unknown' | 'expired' | 'revoked' | 'reused' | 'concurrent' };

/**
 * Access tokens (JWT, 15 minutes) and refresh tokens (random, 7 days, kept only
 * as a keyed hash). A refresh token is replaced on every use; if a replaced one
 * comes back later, someone copied it, and the whole sign-in family is revoked.
 */
@Injectable()
export class SessionService {
  private readonly logger = new Logger('SessionService');

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly secrets: SecretsService,
    private readonly audit: AuditService,
  ) {}

  async start(user: { id: string; role: Role }, client: ClientInfo): Promise<IssuedSession> {
    return this.issue(user, randomUUID(), client);
  }

  async rotate(refreshToken: string, client: ClientInfo, now = new Date()): Promise<RotateResult> {
    const row = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: this.secrets.hash(refreshToken) },
      include: { user: { select: { id: true, role: true, barangayId: true } } },
    });
    if (!row) return { ok: false, reason: 'unknown' };
    if (row.revokedAt) return { ok: false, reason: 'revoked' };
    if (row.replacedAt) {
      if (now.getTime() - row.replacedAt.getTime() < REFRESH_REUSE_GRACE_MS) {
        return { ok: false, reason: 'concurrent' };
      }
      await this.revokeFamily(row.familyId, now);
      this.logger.warn(`Refresh token reused; sign-in family ${row.familyId} revoked.`);
      await this.audit.record({
        action: 'session.reuse_detected',
        entity: 'User',
        entityId: row.userId,
        barangayId: row.user.barangayId,
        actor: { id: row.user.id, role: row.user.role },
        ip: client.ip,
        userAgent: client.userAgent,
      });
      return { ok: false, reason: 'reused' };
    }
    if (row.expiresAt <= now) return { ok: false, reason: 'expired' };

    const claimed = await this.prisma.refreshToken.updateMany({
      where: { id: row.id, replacedAt: null, revokedAt: null },
      data: { replacedAt: now },
    });
    if (claimed.count === 0) return { ok: false, reason: 'concurrent' };

    return {
      ok: true,
      userId: row.userId,
      session: await this.issue(row.user, row.familyId, client, now),
    };
  }

  /** Signs out one browser: the family of the presented token. */
  async end(refreshToken: string): Promise<void> {
    const row = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: this.secrets.hash(refreshToken) },
      select: { familyId: true },
    });
    if (row) await this.revokeFamily(row.familyId);
  }

  /** Signs out everywhere, e.g. after a password change or reset. */
  async endAll(userId: string, now = new Date()): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: now },
    });
  }

  accessToken(user: { id: string; role: Role }): Promise<string> {
    return this.jwt.signAsync({ sub: user.id, role: user.role });
  }

  private async revokeFamily(familyId: string, now = new Date()): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: now },
    });
  }

  private async issue(
    user: { id: string; role: Role },
    familyId: string,
    client: ClientInfo,
    now = new Date(),
  ): Promise<IssuedSession> {
    const refreshToken = randomBytes(32).toString('base64url');
    const refreshExpiresAt = new Date(now.getTime() + REFRESH_TOKEN_TTL_DAYS * 86_400_000);
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: this.secrets.hash(refreshToken),
        familyId,
        expiresAt: refreshExpiresAt,
        ip: client.ip,
        userAgent: client.userAgent,
      },
    });
    return {
      accessToken: await this.accessToken(user),
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      refreshToken,
      refreshExpiresAt,
    };
  }
}
