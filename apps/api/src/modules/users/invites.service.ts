import { randomBytes } from 'node:crypto';
import { ConflictException, Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@esk/db';
import type { Role } from '@esk/types';
import { MESSAGES } from '@esk/validation';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { AuditService } from '../../common/audit/audit.service.js';
import { MailService } from '../../common/email/mail.service.js';
import { SecretsService } from '../../common/security/secrets.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { SeatsService } from './seats.service.js';

export const INVITE_DAYS = 7;

export interface NewInvite {
  barangayId: string | null;
  municipalityId?: string | null;
  email: string;
  role: Role;
  firstName?: string | null;
  lastName?: string | null;
  officialId?: string | null;
}

/** An invite made inside a transaction; its email goes out after the commit. */
export interface IssuedInvite {
  id: string;
  token: string;
  email: string;
  role: Role;
  barangayId: string | null;
}

type Db = Prisma.TransactionClient;

export const inviteSelect = {
  id: true,
  email: true,
  role: true,
  firstName: true,
  lastName: true,
  officialId: true,
  expiresAt: true,
  createdAt: true,
  invitedById: true,
} satisfies Prisma.InviteSelect;

/**
 * Invites (PROJECT_PLAN.md §5.1): the only way officials and admins get an account.
 * The link carries a random token; only its keyed hash is stored. Valid 7 days.
 */
@Injectable()
export class InvitesService {
  private readonly logger = new Logger('InvitesService');

  constructor(
    private readonly prisma: PrismaService,
    private readonly secrets: SecretsService,
    private readonly seats: SeatsService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
  ) {}

  /** Checks the email and seat, replaces an open invite for the same email, and creates the invite. */
  async issue(input: NewInvite, invitedBy: AuthUser | null, db: Db): Promise<IssuedInvite> {
    const taken = await db.user.findUnique({ where: { email: input.email }, select: { id: true } });
    if (taken) throw new ConflictException(MESSAGES.auth.emailTaken);
    if (input.barangayId)
      await this.seats.assertFree(input.barangayId, input.role, { email: input.email }, db);

    const now = new Date();
    await db.invite.updateMany({
      where: {
        email: input.email,
        barangayId: input.barangayId,
        acceptedAt: null,
        revokedAt: null,
      },
      data: { revokedAt: now },
    });
    const token = randomBytes(32).toString('base64url');
    const invite = await db.invite.create({
      data: {
        barangayId: input.barangayId,
        municipalityId: input.municipalityId ?? null,
        email: input.email,
        role: input.role,
        firstName: input.firstName ?? null,
        lastName: input.lastName ?? null,
        officialId: input.officialId ?? null,
        tokenHash: this.secrets.hash(token),
        expiresAt: new Date(now.getTime() + INVITE_DAYS * 86_400_000),
        invitedById: invitedBy?.id ?? null,
      },
      select: { id: true },
    });
    await this.audit.record(
      {
        action: 'invite.created',
        entity: 'Invite',
        entityId: invite.id,
        barangayId: input.barangayId,
        actor: invitedBy,
        after: { email: input.email, role: input.role, officialId: input.officialId ?? null },
      },
      db,
    );
    return {
      id: invite.id,
      token,
      email: input.email,
      role: input.role,
      barangayId: input.barangayId,
    };
  }

  /** Emails an issued invite. Returns false instead of throwing: the invite can be re-sent. */
  async deliver(invite: IssuedInvite, invitedBy: AuthUser | null): Promise<boolean> {
    try {
      const [workspace, inviter] = await Promise.all([
        invite.barangayId
          ? this.prisma.barangay.findUnique({
              where: { id: invite.barangayId },
              select: { name: true, municipality: { select: { name: true } } },
            })
          : null,
        invitedBy
          ? this.prisma.user.findUnique({
              where: { id: invitedBy.id },
              select: { firstName: true, lastName: true },
            })
          : null,
      ]);
      await this.mail.sendInvite(invite.email, {
        token: invite.token,
        role: invite.role,
        workspace: workspace ? `Barangay ${workspace.name}, ${workspace.municipality.name}` : null,
        invitedBy: inviter ? `${inviter.firstName} ${inviter.lastName}` : null,
        days: INVITE_DAYS,
      });
      return true;
    } catch (error) {
      this.logger.error(
        `Invite email to ${invite.email} failed: ${error instanceof Error ? error.message : error}`,
      );
      return false;
    }
  }

  /** Issues one invite in its own transaction and sends it. */
  async create(input: NewInvite, invitedBy: AuthUser | null) {
    const issued = await this.prisma.$transaction((tx) => this.issue(input, invitedBy, tx));
    return { id: issued.id, emailSent: await this.deliver(issued, invitedBy) };
  }

  /** A new link for an open invite (the old link stops working). */
  async resend(inviteId: string, actor: AuthUser, scope: { barangayId: string | null }) {
    const old = await this.prisma.invite.findFirst({
      where: { id: inviteId, barangayId: scope.barangayId, acceptedAt: null, revokedAt: null },
    });
    if (!old) throw new ConflictException(MESSAGES.users.inviteNotOpen);
    return this.create(
      {
        barangayId: old.barangayId,
        municipalityId: old.municipalityId,
        email: old.email,
        role: old.role,
        firstName: old.firstName,
        lastName: old.lastName,
        officialId: old.officialId,
      },
      actor,
    );
  }

  async revoke(
    inviteId: string,
    actor: AuthUser,
    scope: { barangayId: string | null },
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.invite.updateMany({
        where: { id: inviteId, barangayId: scope.barangayId, acceptedAt: null, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (result.count === 0) throw new ConflictException(MESSAGES.users.inviteNotOpen);
      await this.audit.record(
        {
          action: 'invite.revoked',
          entity: 'Invite',
          entityId: inviteId,
          barangayId: scope.barangayId,
          actor,
        },
        tx,
      );
    });
  }

  listOpen(scope: { barangayId: string | null }) {
    return this.prisma.invite.findMany({
      where: {
        barangayId: scope.barangayId,
        acceptedAt: null,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: inviteSelect,
      orderBy: { createdAt: 'desc' },
    });
  }
}
