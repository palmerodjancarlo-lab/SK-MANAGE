import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { Prisma } from '@esk/db';
import type {
  AcceptInviteInput,
  ChangeEmailInput,
  ChangePasswordInput,
  LoginInput,
  ResetPasswordInput,
} from '@esk/validation';
import { MESSAGES } from '@esk/validation';
import { accountProblem } from '../../common/auth/account-checks.js';
import type { AuthUser, ClientInfo } from '../../common/auth/auth-user.js';
import { AuditService } from '../../common/audit/audit.service.js';
import { MailService } from '../../common/email/mail.service.js';
import { SecretsService } from '../../common/security/secrets.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { BCRYPT_COST, LOCKOUT_MINUTES, LOCKOUT_THRESHOLD } from './auth.constants.js';
import { CodesService } from './codes.service.js';
import { type IssuedSession, SessionService } from './session.service.js';

/** Compared against when the email is unknown, so both cases take as long. */
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_COST);

const meSelect = {
  id: true,
  email: true,
  firstName: true,
  middleName: true,
  lastName: true,
  suffix: true,
  role: true,
  contactNumber: true,
  emailVerifiedAt: true,
  municipality: { select: { id: true, name: true } },
  barangay: {
    select: {
      id: true,
      name: true,
      slug: true,
      psgcCode: true,
      workspaceStatus: true,
      setupCompletedAt: true,
      municipality: { select: { name: true, province: { select: { name: true } } } },
    },
  },
} satisfies Prisma.UserSelect;

export type Me = ReturnType<AuthService['toMe']>;

export interface SignedIn {
  session: IssuedSession;
  user: Me;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger('AuthService');

  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionService,
    private readonly codes: CodesService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
    private readonly secrets: SecretsService,
  ) {}

  // ── Sign-in ──────────────────────────────────────────────────────

  async login(input: LoginInput, client: ClientInfo, now = new Date()): Promise<SignedIn> {
    const user = await this.prisma.user.findUnique({
      where: { email: input.email },
      select: {
        id: true,
        role: true,
        barangayId: true,
        passwordHash: true,
        failedLogins: true,
        lockedUntil: true,
        isActive: true,
        archivedAt: true,
        barangay: { select: { workspaceStatus: true } },
      },
    });
    if (!user) {
      await bcrypt.compare(input.password, DUMMY_HASH);
      throw new UnauthorizedException(MESSAGES.auth.signInFailed);
    }

    if (user.lockedUntil && user.lockedUntil > now) {
      const minutes = Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 60_000);
      throw new UnauthorizedException(MESSAGES.auth.locked(minutes));
    }

    if (!(await bcrypt.compare(input.password, user.passwordHash))) {
      const failed = user.failedLogins + 1;
      const lock = failed >= LOCKOUT_THRESHOLD;
      await this.prisma.user.update({
        where: { id: user.id },
        data: lock
          ? { failedLogins: 0, lockedUntil: new Date(now.getTime() + LOCKOUT_MINUTES * 60_000) }
          : { failedLogins: failed },
      });
      if (lock) {
        await this.audit.record({
          action: 'user.locked',
          entity: 'User',
          entityId: user.id,
          barangayId: user.barangayId,
          after: { lockedMinutes: LOCKOUT_MINUTES },
          ip: client.ip,
          userAgent: client.userAgent,
        });
        throw new UnauthorizedException(MESSAGES.auth.locked(LOCKOUT_MINUTES));
      }
      throw new UnauthorizedException(MESSAGES.auth.signInFailed);
    }

    this.assertUsable(user);
    if (user.failedLogins > 0 || user.lockedUntil) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLogins: 0, lockedUntil: null },
      });
    }
    const session = await this.sessions.start(user, client);
    return { session, user: await this.me(user.id) };
  }

  async refresh(refreshToken: string | undefined, client: ClientInfo): Promise<SignedIn> {
    if (!refreshToken) throw new UnauthorizedException(MESSAGES.auth.sessionExpired);
    const result = await this.sessions.rotate(refreshToken, client);
    if (!result.ok) throw new UnauthorizedException(MESSAGES.auth.sessionExpired);

    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: result.userId },
      select: {
        role: true,
        isActive: true,
        archivedAt: true,
        barangay: { select: { workspaceStatus: true } },
      },
    });
    try {
      this.assertUsable(user);
    } catch (error) {
      await this.sessions.end(result.session.refreshToken);
      throw error;
    }
    return { session: result.session, user: await this.me(result.userId) };
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (refreshToken) await this.sessions.end(refreshToken);
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: meSelect,
    });
    const pending = await this.codes.findOpen(userId, 'CHANGE_EMAIL');
    return this.toMe(user, pending?.newEmail ?? null);
  }

  toMe(user: Prisma.UserGetPayload<{ select: typeof meSelect }>, pendingEmail: string | null) {
    const { emailVerifiedAt, barangay, ...rest } = user;
    return {
      ...rest,
      emailVerified: emailVerifiedAt != null,
      pendingEmail,
      barangay: barangay && {
        id: barangay.id,
        name: barangay.name,
        slug: barangay.slug,
        psgcCode: barangay.psgcCode,
        workspaceStatus: barangay.workspaceStatus,
        setupCompleted: barangay.setupCompletedAt != null,
        municipality: barangay.municipality.name,
        province: barangay.municipality.province?.name ?? null,
      },
    };
  }

  async updateProfile(
    actor: AuthUser,
    input: {
      firstName?: string;
      middleName?: string | null;
      lastName?: string;
      suffix?: string | null;
      contactNumber?: string | null;
    },
    client: ClientInfo,
  ) {
    const keys = Object.keys(input) as Array<keyof typeof input>;
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.user.findUniqueOrThrow({ where: { id: actor.id }, select: meSelect });
      await tx.user.update({ where: { id: actor.id }, data: { ...input, updatedById: actor.id } });
      await this.audit.record(
        {
          action: 'user.profile_updated',
          entity: 'User',
          entityId: actor.id,
          barangayId: actor.barangayId,
          actor,
          before: Object.fromEntries(keys.map((k) => [k, before[k]])),
          after: input,
          ...client,
        },
        tx,
      );
    });
    return this.me(actor.id);
  }

  // ── Passwords ────────────────────────────────────────────────────

  /** Always answers the same, whether or not the email has an account. */
  async forgotPassword(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, isActive: true, archivedAt: true },
    });
    if (!user || !user.isActive || user.archivedAt) return;

    const issued = await this.codes.issue(user.id, 'RESET_PASSWORD', { quietCooldown: true });
    if (!issued) return;
    try {
      await this.mail.sendCode(email, 'RESET_PASSWORD', issued.code, issued.minutes);
    } catch (error) {
      this.logger.error(
        `Password reset email failed: ${error instanceof Error ? error.message : error}`,
      );
    }
  }

  async resetPassword(input: ResetPasswordInput, client: ClientInfo): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { email: input.email },
      select: {
        id: true,
        role: true,
        barangayId: true,
        isActive: true,
        archivedAt: true,
        emailVerifiedAt: true,
      },
    });
    if (!user || !user.isActive || user.archivedAt)
      throw new BadRequestException(MESSAGES.auth.codeWrong);

    await this.codes.consume(user.id, 'RESET_PASSWORD', input.code);
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          passwordHash: await bcrypt.hash(input.newPassword, BCRYPT_COST),
          passwordChangedAt: now,
          failedLogins: 0,
          lockedUntil: null,
          // The code reached their inbox, so the address works.
          emailVerifiedAt: user.emailVerifiedAt ?? now,
        },
      });
      await tx.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: now },
      });
      await this.audit.record(
        {
          action: 'user.password_reset',
          entity: 'User',
          entityId: user.id,
          barangayId: user.barangayId,
          actor: { id: user.id, role: user.role },
          ip: client.ip,
          userAgent: client.userAgent,
        },
        tx,
      );
    });
  }

  async changePassword(
    actor: AuthUser,
    input: ChangePasswordInput,
    client: ClientInfo,
  ): Promise<SignedIn> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: actor.id },
      select: { passwordHash: true },
    });
    if (!(await bcrypt.compare(input.currentPassword, user.passwordHash))) {
      throw new BadRequestException(MESSAGES.auth.currentPasswordWrong);
    }
    if (input.currentPassword === input.newPassword)
      throw new BadRequestException(MESSAGES.auth.samePassword);

    // Whole seconds: access tokens carry `iat` in seconds, and this browser's new one must pass.
    const now = new Date(Math.floor(Date.now() / 1000) * 1000);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: actor.id },
        data: {
          passwordHash: await bcrypt.hash(input.newPassword, BCRYPT_COST),
          passwordChangedAt: now,
        },
      });
      await tx.refreshToken.updateMany({
        where: { userId: actor.id, revokedAt: null },
        data: { revokedAt: now },
      });
      await this.audit.record(
        {
          action: 'user.password_changed',
          entity: 'User',
          entityId: actor.id,
          barangayId: actor.barangayId,
          actor,
          ip: client.ip,
          userAgent: client.userAgent,
        },
        tx,
      );
    });
    // Other browsers are signed out; this one continues with a new session.
    const session = await this.sessions.start(actor, client);
    return { session, user: await this.me(actor.id) };
  }

  // ── Email ────────────────────────────────────────────────────────

  async sendVerification(actor: AuthUser): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: actor.id },
      select: { email: true, emailVerifiedAt: true },
    });
    if (user.emailVerifiedAt) throw new ConflictException(MESSAGES.auth.emailAlreadyVerified);
    const issued = (await this.codes.issue(actor.id, 'VERIFY_EMAIL'))!;
    await this.sendOrFail(() =>
      this.mail.sendCode(user.email, 'VERIFY_EMAIL', issued.code, issued.minutes),
    );
  }

  async verifyEmail(actor: AuthUser, code: string, client: ClientInfo) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: actor.id },
      select: { emailVerifiedAt: true },
    });
    if (user.emailVerifiedAt) throw new ConflictException(MESSAGES.auth.emailAlreadyVerified);
    await this.codes.consume(actor.id, 'VERIFY_EMAIL', code);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: actor.id }, data: { emailVerifiedAt: new Date() } });
      await this.audit.record(
        {
          action: 'user.email_verified',
          entity: 'User',
          entityId: actor.id,
          barangayId: actor.barangayId,
          actor,
          ...client,
        },
        tx,
      );
    });
    return this.me(actor.id);
  }

  async requestEmailChange(actor: AuthUser, input: ChangeEmailInput) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: actor.id },
      select: { email: true, passwordHash: true },
    });
    if (!(await bcrypt.compare(input.password, user.passwordHash))) {
      throw new BadRequestException(MESSAGES.auth.currentPasswordWrong);
    }
    if (input.newEmail === user.email) throw new BadRequestException(MESSAGES.auth.sameEmail);
    if (
      await this.prisma.user.findUnique({ where: { email: input.newEmail }, select: { id: true } })
    ) {
      throw new ConflictException(MESSAGES.auth.emailTaken);
    }

    const issued = (await this.codes.issue(actor.id, 'CHANGE_EMAIL', {
      newEmail: input.newEmail,
    }))!;
    await this.sendOrFail(() =>
      this.mail.sendCode(input.newEmail, 'CHANGE_EMAIL', issued.code, issued.minutes),
    );
    try {
      await this.mail.sendEmailChangeNotice(user.email, input.newEmail);
    } catch (error) {
      this.logger.error(
        `Email change notice failed: ${error instanceof Error ? error.message : error}`,
      );
    }
    return this.me(actor.id);
  }

  async confirmEmailChange(actor: AuthUser, code: string, client: ClientInfo) {
    const used = await this.codes.consume(actor.id, 'CHANGE_EMAIL', code);
    const newEmail = used.newEmail;
    if (!newEmail) throw new BadRequestException(MESSAGES.auth.noEmailChange);

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: actor.id },
          data: { email: newEmail, emailVerifiedAt: new Date() },
        });
        await this.audit.record(
          {
            action: 'user.email_changed',
            entity: 'User',
            entityId: actor.id,
            barangayId: actor.barangayId,
            actor,
            before: { email: actor.email },
            after: { email: newEmail },
            ...client,
          },
          tx,
        );
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(MESSAGES.auth.emailTaken);
      }
      throw error;
    }
    return this.me(actor.id);
  }

  async cancelEmailChange(actor: AuthUser): Promise<void> {
    await this.codes.cancel(actor.id, 'CHANGE_EMAIL');
  }

  // ── Invites ──────────────────────────────────────────────────────

  private async openInvite(token: string) {
    const invite = await this.prisma.invite.findUnique({
      where: { tokenHash: this.secrets.hash(token) },
      include: {
        barangay: {
          select: {
            name: true,
            municipality: { select: { name: true, province: { select: { name: true } } } },
          },
        },
      },
    });
    if (!invite || invite.acceptedAt || invite.revokedAt || invite.expiresAt <= new Date()) {
      throw new NotFoundException(MESSAGES.auth.inviteInvalid);
    }
    return invite;
  }

  /** What the invite page shows before the person sets a password. */
  async previewInvite(token: string) {
    const invite = await this.openInvite(token);
    return {
      email: invite.email,
      role: invite.role,
      firstName: invite.firstName,
      lastName: invite.lastName,
      expiresAt: invite.expiresAt,
      workspace: invite.barangay && {
        name: invite.barangay.name,
        municipality: invite.barangay.municipality.name,
        province: invite.barangay.municipality.province?.name ?? null,
      },
      accountExists:
        (await this.prisma.user.findUnique({
          where: { email: invite.email },
          select: { id: true },
        })) != null,
    };
  }

  async acceptInvite(input: AcceptInviteInput, client: ClientInfo): Promise<SignedIn> {
    const invite = await this.openInvite(input.token);
    const now = new Date();

    let user: { id: string; role: AuthUser['role'] };
    try {
      user = await this.prisma.$transaction(async (tx) => {
        // Only one request can accept an invite.
        const claimed = await tx.invite.updateMany({
          where: { id: invite.id, acceptedAt: null, revokedAt: null },
          data: { acceptedAt: now },
        });
        if (claimed.count === 0) throw new NotFoundException(MESSAGES.auth.inviteInvalid);

        const created = await tx.user.create({
          data: {
            email: invite.email,
            passwordHash: await bcrypt.hash(input.password, BCRYPT_COST),
            firstName: input.firstName,
            middleName: input.middleName ?? null,
            lastName: input.lastName,
            suffix: input.suffix ?? null,
            contactNumber: input.contactNumber ?? null,
            role: invite.role,
            barangayId: invite.barangayId,
            municipalityId: invite.municipalityId,
            emailVerifiedAt: now,
            createdById: invite.invitedById,
          },
          select: { id: true, role: true },
        });
        await tx.invite.update({ where: { id: invite.id }, data: { acceptedUserId: created.id } });
        if (invite.officialId) {
          await tx.councilOfficial.updateMany({
            where: {
              id: invite.officialId,
              barangayId: invite.barangayId ?? undefined,
              userId: null,
            },
            data: { userId: created.id },
          });
        }
        await this.audit.record(
          {
            action: 'invite.accepted',
            entity: 'User',
            entityId: created.id,
            barangayId: invite.barangayId,
            actor: created,
            after: { email: invite.email, role: invite.role, inviteId: invite.id },
            ...client,
          },
          tx,
        );
        return created;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(MESSAGES.auth.inviteEmailHasAccount);
      }
      throw error;
    }

    const session = await this.sessions.start(user, client);
    return { session, user: await this.me(user.id) };
  }

  // ── Helpers ──────────────────────────────────────────────────────

  private assertUsable(user: Parameters<typeof accountProblem>[0]): void {
    const problem = accountProblem(user);
    if (problem === 'deactivated') throw new ForbiddenException(MESSAGES.auth.deactivated);
    if (problem === 'workspace') throw new ForbiddenException(MESSAGES.auth.workspaceNotActive);
  }

  private async sendOrFail(send: () => Promise<void>): Promise<void> {
    try {
      await send();
    } catch (error) {
      this.logger.error(`Email failed: ${error instanceof Error ? error.message : error}`);
      throw new ServiceUnavailableException(MESSAGES.auth.emailSendFailed);
    }
  }
}
