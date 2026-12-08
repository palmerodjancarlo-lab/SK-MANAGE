import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { defaultListRows, type Prisma } from '@esk/db';
import { manilaDate, POSITION_ROLES } from '@esk/types';
import {
  MESSAGES,
  type OnboardingRequestInput,
  type onboardingListQuerySchema,
} from '@esk/validation';
import type { z } from 'zod';
import type { AuthUser, ClientInfo } from '../../common/auth/auth-user.js';
import { AuditService } from '../../common/audit/audit.service.js';
import { MailService } from '../../common/email/mail.service.js';
import { FilesService } from '../../common/files/files.service.js';
import { listResponse, pageArgs } from '../../common/http/paginate.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { InvitesService } from '../users/invites.service.js';

/** OPEN: can be accepted. EXPIRED and OPEN can be sent again; ACCEPTED is done. */
export interface ApprovalInvite {
  id: string;
  state: 'OPEN' | 'EXPIRED' | 'ACCEPTED' | 'CANCELLED';
  expiresAt: Date;
  acceptedAt: Date | null;
}

const requestInclude = {
  barangay: {
    select: {
      id: true,
      name: true,
      psgcCode: true,
      municipality: { select: { id: true, name: true, province: { select: { name: true } } } },
    },
  },
} satisfies Prisma.OnboardingRequestInclude;

/** "Barangay Tawiran, Santa Cruz, Marinduque". */
export function workspaceName(b: {
  name: string;
  municipality: { name: string; province?: { name: string } | null };
}) {
  return [`Barangay ${b.name}`, b.municipality.name, b.municipality.province?.name]
    .filter(Boolean)
    .join(', ');
}

export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/ñ/gi, 'n')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

/**
 * Opening a workspace (PROJECT_PLAN.md §5.0): a chairperson asks, a super admin or
 * the municipal admin approves, the workspace is created and the requester invited.
 */
@Injectable()
export class OnboardingService {
  private readonly logger = new Logger('OnboardingService');

  constructor(
    private readonly prisma: PrismaService,
    private readonly files: FilesService,
    private readonly invites: InvitesService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
  ) {}

  async submit(
    input: OnboardingRequestInput,
    proof: { bytes: Buffer; mimeType: string; fileName: string },
    client: ClientInfo,
  ) {
    const barangay = await this.prisma.barangay.findUnique({
      where: { id: input.barangayId },
      select: {
        id: true,
        name: true,
        municipalityId: true,
        municipality: { select: { name: true, province: { select: { name: true } } } },
      },
    });
    if (!barangay) throw new NotFoundException(MESSAGES.common.notFound);

    const request = await this.prisma.$transaction(async (tx) => {
      // Only one request per barangay at a time: PENDING marks it as taken.
      const claimed = await tx.barangay.updateMany({
        where: { id: barangay.id, workspaceStatus: null },
        data: { workspaceStatus: 'PENDING' },
      });
      if (claimed.count === 0) throw new ConflictException(MESSAGES.onboarding.hasWorkspace);
      const file = await this.files.save(
        {
          barangayId: barangay.id,
          purpose: 'onboarding-proof',
          visibility: 'PRIVATE',
          createdById: null,
          ...proof,
        },
        tx,
      );
      const created = await tx.onboardingRequest.create({
        data: {
          barangayId: barangay.id,
          municipalityId: barangay.municipalityId,
          requesterName: input.requesterName,
          requesterEmail: input.requesterEmail,
          requesterPhone: input.requesterPhone ?? null,
          position: input.position,
          message: input.message,
          proofFileId: file.id,
        },
        select: { id: true, status: true, createdAt: true },
      });
      await this.audit.record(
        {
          action: 'onboarding.requested',
          entity: 'OnboardingRequest',
          entityId: created.id,
          barangayId: barangay.id,
          after: { requesterEmail: input.requesterEmail, position: input.position },
          ...client,
        },
        tx,
      );
      return created;
    });

    this.mail
      .sendOnboardingReceived(input.requesterEmail, workspaceName(barangay))
      .catch((error: unknown) => {
        this.logger.error(
          `Onboarding receipt email failed: ${error instanceof Error ? error.message : error}`,
        );
      });
    return request;
  }

  async list(actor: AuthUser, query: z.output<typeof onboardingListQuerySchema>) {
    const where: Prisma.OnboardingRequestWhereInput = {
      status: query.status,
      municipalityId: this.municipalityScope(actor),
    };
    const [rows, total] = await Promise.all([
      this.prisma.onboardingRequest.findMany({
        where,
        include: requestInclude,
        orderBy: [{ createdAt: query.order }, { id: 'asc' }],
        ...pageArgs(query),
      }),
      this.prisma.onboardingRequest.count({ where }),
    ]);
    return listResponse(rows, total, query);
  }

  async get(actor: AuthUser, id: string) {
    const request = await this.prisma.onboardingRequest.findUnique({
      where: { id },
      include: requestInclude,
    });
    if (!request) throw new NotFoundException(MESSAGES.common.notFound);
    const scope = this.municipalityScope(actor);
    if (scope && request.municipalityId !== scope)
      throw new ForbiddenException(MESSAGES.onboarding.otherMunicipality);
    return request;
  }

  /** The request with the state of the invite its approval sent. */
  async detail(actor: AuthUser, id: string) {
    const request = await this.get(actor, id);
    return { ...request, invite: await this.inviteFor(request) };
  }

  /**
   * The invite an approval sent to the requester: the newest one for that email in
   * the workspace (sending it again replaces the old link). Null until approved.
   */
  async inviteFor(request: {
    status: string;
    barangayId: string;
    requesterEmail: string;
  }): Promise<ApprovalInvite | null> {
    if (request.status !== 'APPROVED') return null;
    const invite = await this.prisma.invite.findFirst({
      where: { barangayId: request.barangayId, email: request.requesterEmail },
      orderBy: { createdAt: 'desc' },
      select: { id: true, expiresAt: true, acceptedAt: true, revokedAt: true },
    });
    if (!invite) return null;
    const state = invite.acceptedAt
      ? 'ACCEPTED'
      : invite.revokedAt
        ? 'CANCELLED'
        : invite.expiresAt <= new Date()
          ? 'EXPIRED'
          : 'OPEN';
    return { id: invite.id, state, expiresAt: invite.expiresAt, acceptedAt: invite.acceptedAt };
  }

  /** A new link for the requester when the first email failed or the link ran out. */
  async resendInvite(actor: AuthUser, id: string) {
    const request = await this.get(actor, id);
    if (request.status !== 'APPROVED') throw new ConflictException(MESSAGES.onboarding.notApproved);
    const invite = await this.inviteFor(request);
    if (invite?.state === 'ACCEPTED') {
      throw new ConflictException(MESSAGES.onboarding.alreadySignedUp);
    }
    if (!invite || invite.state === 'CANCELLED') {
      throw new ConflictException(MESSAGES.users.inviteNotOpen);
    }
    return this.invites.resend(invite.id, actor, { barangayId: request.barangayId });
  }

  async proof(actor: AuthUser, id: string) {
    const request = await this.get(actor, id);
    const file = request.proofFileId ? await this.files.find(request.proofFileId) : null;
    if (!file) throw new NotFoundException(MESSAGES.common.notFound);
    return file;
  }

  async approve(actor: AuthUser, id: string) {
    const request = await this.get(actor, id);
    if (request.status !== 'PENDING') throw new ConflictException(MESSAGES.onboarding.notPending);
    if (
      await this.prisma.user.findUnique({
        where: { email: request.requesterEmail },
        select: { id: true },
      })
    ) {
      throw new ConflictException(MESSAGES.onboarding.requesterHasAccount);
    }

    const slug = await this.freeSlug(request.barangay);
    const issued = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.onboardingRequest.updateMany({
        where: { id, status: 'PENDING' },
        data: { status: 'APPROVED', reviewedById: actor.id, reviewedAt: new Date() },
      });
      if (claimed.count === 0) throw new ConflictException(MESSAGES.onboarding.notPending);

      await tx.barangay.update({
        where: { id: request.barangayId },
        data: { slug, workspaceStatus: 'ACTIVE' },
      });
      await tx.workspaceSettings.create({
        data: {
          barangayId: request.barangayId,
          fiscalYear: Number(manilaDate().slice(0, 4)),
          createdById: actor.id,
        },
      });
      await tx.listItem.createMany({
        data: defaultListRows(request.barangayId, actor.id),
        skipDuplicates: true,
      });
      await this.audit.record(
        {
          action: 'onboarding.approved',
          entity: 'OnboardingRequest',
          entityId: id,
          barangayId: request.barangayId,
          actor,
          after: { slug },
        },
        tx,
      );
      return this.invites.issue(
        {
          barangayId: request.barangayId,
          email: request.requesterEmail,
          role: POSITION_ROLES[request.position],
        },
        actor,
        tx,
      );
    });

    const emailSent = await this.invites.deliver(issued, actor);
    return { workspace: { id: request.barangayId, slug }, inviteId: issued.id, emailSent };
  }

  async reject(actor: AuthUser, id: string, reason: string) {
    const request = await this.get(actor, id);
    if (request.status !== 'PENDING') throw new ConflictException(MESSAGES.onboarding.notPending);
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.onboardingRequest.updateMany({
        where: { id, status: 'PENDING' },
        data: {
          status: 'REJECTED',
          reviewedById: actor.id,
          reviewedAt: new Date(),
          reviewNote: reason,
        },
      });
      if (claimed.count === 0) throw new ConflictException(MESSAGES.onboarding.notPending);
      // The barangay can ask again.
      await tx.barangay.updateMany({
        where: { id: request.barangayId, workspaceStatus: 'PENDING' },
        data: { workspaceStatus: null },
      });
      await this.audit.record(
        {
          action: 'onboarding.rejected',
          entity: 'OnboardingRequest',
          entityId: id,
          barangayId: request.barangayId,
          actor,
          after: { reason },
        },
        tx,
      );
    });
    this.mail
      .sendOnboardingRejected(request.requesterEmail, workspaceName(request.barangay), reason)
      .catch((error: unknown) => {
        this.logger.error(
          `Rejection email failed: ${error instanceof Error ? error.message : error}`,
        );
      });
  }

  /** Municipal admins see only their municipality; super admins see all. */
  private municipalityScope(actor: AuthUser): string | undefined {
    return actor.role === 'MUNICIPAL_ADMIN' ? (actor.municipalityId ?? '__none__') : undefined;
  }

  /** `tawiran`, else `tawiran-santa-cruz`, else with the province, else numbered. */
  private async freeSlug(b: {
    name: string;
    municipality: { name: string; province: { name: string } | null };
  }) {
    const base = [slugify(b.name), slugify(`${b.name} ${b.municipality.name}`)];
    if (b.municipality.province)
      base.push(slugify(`${b.name} ${b.municipality.name} ${b.municipality.province.name}`));
    for (const candidate of base) {
      if (
        !(await this.prisma.barangay.findUnique({
          where: { slug: candidate },
          select: { id: true },
        }))
      )
        return candidate;
    }
    const last = base[base.length - 1]!;
    for (let n = 2; ; n++) {
      const candidate = `${last}-${n}`;
      if (
        !(await this.prisma.barangay.findUnique({
          where: { slug: candidate },
          select: { id: true },
        }))
      )
        return candidate;
    }
  }
}
