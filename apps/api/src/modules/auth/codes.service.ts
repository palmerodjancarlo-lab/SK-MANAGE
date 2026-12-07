import { randomInt, timingSafeEqual } from 'node:crypto';
import { BadRequestException, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import type { AuthCode, AuthCodePurpose } from '@esk/db';
import { MESSAGES } from '@esk/validation';
import { SecretsService } from '../../common/security/secrets.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CODE_MAX_ATTEMPTS, CODE_RESEND_SECONDS, CODE_TTL_MINUTES } from './auth.constants.js';

/**
 * 6-digit one-time codes (PROJECT_PLAN.md §5.1): stored as a keyed hash, valid
 * 15 minutes (10 for an email change), at most 5 wrong tries, one open code per
 * purpose. Asking again within a minute is refused, so inboxes are not flooded.
 */
@Injectable()
export class CodesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly secrets: SecretsService,
  ) {}

  /**
   * Creates a code and returns it in plain text, for the email. Returns null instead
   * of refusing when `quietCooldown` is set (forgot password must not reveal accounts).
   */
  async issue(
    userId: string,
    purpose: AuthCodePurpose,
    options: { newEmail?: string; quietCooldown?: boolean } = {},
  ): Promise<{ code: string; minutes: number } | null> {
    const now = new Date();
    const latest = await this.prisma.authCode.findFirst({
      where: { userId, purpose },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });
    const waited = latest ? (now.getTime() - latest.createdAt.getTime()) / 1000 : Infinity;
    if (waited < CODE_RESEND_SECONDS) {
      if (options.quietCooldown) return null;
      throw new HttpException(
        MESSAGES.auth.codeWait(Math.ceil(CODE_RESEND_SECONDS - waited)),
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const minutes = CODE_TTL_MINUTES[purpose];
    await this.prisma.$transaction([
      this.prisma.authCode.updateMany({
        where: { userId, purpose, consumedAt: null },
        data: { consumedAt: now },
      }),
      this.prisma.authCode.create({
        data: {
          userId,
          purpose,
          codeHash: this.hash(userId, purpose, code),
          newEmail: options.newEmail ?? null,
          expiresAt: new Date(now.getTime() + minutes * 60_000),
        },
      }),
    ]);
    return { code, minutes };
  }

  /** Checks and uses up a code. Throws a plain-language 400 when it does not match. */
  async consume(userId: string, purpose: AuthCodePurpose, code: string): Promise<AuthCode> {
    const now = new Date();
    const open = await this.prisma.authCode.findFirst({
      where: { userId, purpose, consumedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: 'desc' },
    });
    if (!open) throw new BadRequestException(MESSAGES.auth.codeWrong);

    if (!this.matches(open.codeHash, this.hash(userId, purpose, code))) {
      const attempts = open.attempts + 1;
      const spent = attempts >= CODE_MAX_ATTEMPTS;
      await this.prisma.authCode.update({
        where: { id: open.id },
        data: { attempts, ...(spent ? { consumedAt: now } : {}) },
      });
      throw new BadRequestException(
        spent ? MESSAGES.auth.codeTooManyTries : MESSAGES.auth.codeWrong,
      );
    }

    // Only one request can use a code, even if two arrive together.
    const used = await this.prisma.authCode.updateMany({
      where: { id: open.id, consumedAt: null },
      data: { consumedAt: now },
    });
    if (used.count === 0) throw new BadRequestException(MESSAGES.auth.codeWrong);
    return open;
  }

  /** The open (unused, unexpired) code of a purpose, if any. */
  findOpen(userId: string, purpose: AuthCodePurpose) {
    return this.prisma.authCode.findFirst({
      where: { userId, purpose, consumedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async cancel(userId: string, purpose: AuthCodePurpose): Promise<void> {
    await this.prisma.authCode.updateMany({
      where: { userId, purpose, consumedAt: null },
      data: { consumedAt: new Date() },
    });
  }

  private hash(userId: string, purpose: AuthCodePurpose, code: string): string {
    return this.secrets.hash(`code:${userId}:${purpose}:${code}`);
  }

  private matches(a: string, b: string): boolean {
    const x = Buffer.from(a);
    const y = Buffer.from(b);
    return x.length === y.length && timingSafeEqual(x, y);
  }
}
