import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { OfficialPosition, Prisma } from '@esk/db';
import {
  manilaDate,
  MAX_KAGAWAD,
  POSITION_LABELS,
  POSITION_ROLES,
  type Role,
  SINGLE_SEAT_POSITIONS,
} from '@esk/types';
import type { CouncilOfficialInput, CouncilTermInput } from '@esk/validation';
import {
  MESSAGES,
  type endOfficialSchema,
  type updateCouncilOfficialSchema,
  type updateCouncilTermSchema,
} from '@esk/validation';
import type { z } from 'zod';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { AuditService } from '../../common/audit/audit.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { SessionService } from '../auth/session.service.js';
import { type IssuedInvite, InvitesService } from '../users/invites.service.js';
import { SeatsService } from '../users/seats.service.js';

type Db = Prisma.TransactionClient;

const POSITION_ORDER: Record<OfficialPosition, number> = {
  CHAIRPERSON: 0,
  KAGAWAD: 1,
  SECRETARY: 2,
  TREASURER: 3,
};
/** Accounts that may hold a council seat. Workspace administrators are IT support, not SK officers. */
const SEATABLE_ROLES: readonly Role[] = [
  'SK_CHAIRPERSON',
  'SK_SECRETARY',
  'SK_TREASURER',
  'SK_KAGAWAD',
  'KK_MEMBER',
];

const officialSelect = {
  id: true,
  termId: true,
  position: true,
  kind: true,
  firstName: true,
  middleName: true,
  lastName: true,
  suffix: true,
  email: true,
  sortOrder: true,
  startedOn: true,
  endedOn: true,
  endReason: true,
  userId: true,
  user: { select: { id: true, email: true, role: true, isActive: true } },
} satisfies Prisma.CouncilOfficialSelect;

/** `YYYY-MM-DD` ↔ the Date Prisma stores in a @db.Date column. */
const toDate = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const fromDate = (date: Date) => date.toISOString().slice(0, 10);

/**
 * Council terms and officials (PROJECT_PLAN.md §5.0 Term handover): past, active
 * and incoming terms; elected and appointed seats; a KK member appointed as an
 * officer and the appointment ended; the handover that deactivates the outgoing
 * officials' accounts and invites the new ones. Records keep who did what.
 */
@Injectable()
export class CouncilService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly invites: InvitesService,
    private readonly seats: SeatsService,
    private readonly sessions: SessionService,
  ) {}

  /** Terms with their officials, newest first; dates as YYYY-MM-DD. With `id`, that term only. */
  async terms(barangayId: string, id?: string) {
    const terms = await this.prisma.councilTerm.findMany({
      where: { barangayId, ...(id ? { id } : {}) },
      select: {
        id: true,
        label: true,
        startsOn: true,
        endsOn: true,
        status: true,
        startedAt: true,
        endedAt: true,
        officials: { select: officialSelect },
      },
      orderBy: { startsOn: 'desc' },
    });
    return terms.map((term) => ({
      ...term,
      startsOn: fromDate(term.startsOn),
      endsOn: fromDate(term.endsOn),
      officials: term.officials
        .map((o) => ({
          ...o,
          startedOn: o.startedOn && fromDate(o.startedOn),
          endedOn: o.endedOn && fromDate(o.endedOn),
        }))
        .sort(
          (a, b) =>
            POSITION_ORDER[a.position] - POSITION_ORDER[b.position] || a.sortOrder - b.sortOrder,
        ),
    }));
  }

  async createTerm(actor: AuthUser, barangayId: string, input: CouncilTermInput) {
    if (input.endsOn <= input.startsOn) throw new BadRequestException(MESSAGES.council.datesOrder);
    const existing = await this.prisma.councilTerm.findMany({
      where: { barangayId, status: { in: ['ACTIVE', 'INCOMING'] } },
      select: { status: true, startsOn: true },
    });
    const active = existing.find((t) => t.status === 'ACTIVE');
    if (input.status === 'ACTIVE' && active)
      throw new ConflictException(MESSAGES.council.activeExists);
    if (input.status === 'INCOMING') {
      if (existing.some((t) => t.status === 'INCOMING'))
        throw new ConflictException(MESSAGES.council.incomingExists);
      if (active && input.startsOn <= fromDate(active.startsOn)) {
        throw new BadRequestException(MESSAGES.council.startsBeforeActive);
      }
    }
    const created = await this.prisma.$transaction(async (tx) => {
      const term = await tx.councilTerm.create({
        data: {
          barangayId,
          label: input.label,
          startsOn: toDate(input.startsOn),
          endsOn: toDate(input.endsOn),
          status: input.status,
          startedAt: input.status === 'ACTIVE' ? new Date() : null,
          createdById: actor.id,
        },
        select: { id: true },
      });
      await this.audit.record(
        {
          action: 'council.term_created',
          entity: 'CouncilTerm',
          entityId: term.id,
          barangayId,
          actor,
          after: input,
        },
        tx,
      );
      return term;
    });
    return this.termView(barangayId, created.id);
  }

  private async termView(barangayId: string, id: string) {
    const [term] = await this.terms(barangayId, id);
    if (!term) throw new NotFoundException(MESSAGES.common.notFound);
    return term;
  }

  async updateTerm(
    actor: AuthUser,
    barangayId: string,
    id: string,
    input: z.output<typeof updateCouncilTermSchema>,
  ) {
    const term = await this.term(barangayId, id);
    if (term.status === 'PAST') throw new ConflictException(MESSAGES.council.pastTerm);
    const startsOn = input.startsOn ?? fromDate(term.startsOn);
    const endsOn = input.endsOn ?? fromDate(term.endsOn);
    if (endsOn <= startsOn) throw new BadRequestException(MESSAGES.council.datesOrder);
    await this.prisma.$transaction(async (tx) => {
      await tx.councilTerm.update({
        where: { id },
        data: {
          label: input.label,
          startsOn: toDate(startsOn),
          endsOn: toDate(endsOn),
          updatedById: actor.id,
        },
      });
      await this.audit.record(
        {
          action: 'council.term_updated',
          entity: 'CouncilTerm',
          entityId: id,
          barangayId,
          actor,
          before: {
            label: term.label,
            startsOn: fromDate(term.startsOn),
            endsOn: fromDate(term.endsOn),
          },
          after: { label: input.label ?? term.label, startsOn, endsOn },
        },
        tx,
      );
    });
    return this.termView(barangayId, id);
  }

  async addOfficial(
    actor: AuthUser,
    barangayId: string,
    termId: string,
    input: CouncilOfficialInput,
  ) {
    const term = await this.term(barangayId, termId);
    if (term.status === 'PAST') throw new ConflictException(MESSAGES.council.pastTerm);
    if (input.sendInvite && !input.userId) {
      if (term.status !== 'ACTIVE') throw new BadRequestException(MESSAGES.council.activeTermOnly);
      if (!input.email) throw new BadRequestException(MESSAGES.council.emailNeeded);
    }

    let invite: IssuedInvite | null = null;
    const official = await this.prisma.$transaction(async (tx) => {
      await this.assertSeatOpen(tx, termId, input.position);
      const linked = input.userId
        ? await this.linkable(tx, barangayId, termId, input.userId)
        : null;
      if (linked && term.status === 'ACTIVE')
        await this.giveSeatRole(tx, actor, barangayId, linked, input.position);

      const created = await tx.councilOfficial.create({
        data: {
          termId,
          barangayId,
          userId: linked?.id ?? null,
          position: input.position,
          kind: input.kind,
          firstName: input.firstName,
          middleName: input.middleName,
          lastName: input.lastName,
          suffix: input.suffix,
          email: input.email ?? linked?.email ?? null,
          startedOn: input.startedOn ? toDate(input.startedOn) : null,
          sortOrder: await tx.councilOfficial.count({ where: { termId } }),
          createdById: actor.id,
        },
        select: officialSelect,
      });
      await this.audit.record(
        {
          action:
            input.kind === 'APPOINTED' ? 'council.official_appointed' : 'council.official_added',
          entity: 'CouncilOfficial',
          entityId: created.id,
          barangayId,
          actor,
          after: { termId, position: input.position, kind: input.kind, userId: linked?.id ?? null },
        },
        tx,
      );
      if (input.sendInvite && !linked && input.email) {
        invite = await this.invites.issue(
          {
            barangayId,
            email: input.email,
            role: POSITION_ROLES[input.position],
            firstName: input.firstName,
            lastName: input.lastName,
            officialId: created.id,
          },
          actor,
          tx,
        );
      }
      return created;
    });
    const emailSent = invite ? await this.invites.deliver(invite, actor) : null;
    return { official, inviteSent: emailSent };
  }

  async updateOfficial(
    actor: AuthUser,
    barangayId: string,
    id: string,
    input: z.output<typeof updateCouncilOfficialSchema>,
  ) {
    const before = await this.official(barangayId, id);
    if (before.term.status === 'PAST') throw new ConflictException(MESSAGES.council.pastTerm);
    if (before.endedOn) throw new ConflictException(MESSAGES.council.seatEnded);
    const moving = input.position && input.position !== before.position;

    return this.prisma.$transaction(async (tx) => {
      if (moving) {
        await this.assertSeatOpen(tx, before.termId, input.position!, id);
        if (before.user && before.term.status === 'ACTIVE') {
          await this.giveSeatRole(tx, actor, barangayId, before.user, input.position!);
        }
      }
      const after = await tx.councilOfficial.update({
        where: { id },
        data: {
          ...input,
          startedOn:
            input.startedOn === undefined ? undefined : input.startedOn && toDate(input.startedOn),
          updatedById: actor.id,
        },
        select: officialSelect,
      });
      await this.audit.record(
        {
          action: 'council.official_corrected',
          entity: 'CouncilOfficial',
          entityId: id,
          barangayId,
          actor,
          before: Object.fromEntries(
            Object.keys(input).map((k) => [k, (before as Record<string, unknown>)[k]]),
          ),
          after: input,
        },
        tx,
      );
      return after;
    });
  }

  /** Ends a seat (e.g. an appointment). The linked account is deactivated or made a KK member again. */
  async endOfficial(
    actor: AuthUser,
    barangayId: string,
    id: string,
    input: z.output<typeof endOfficialSchema>,
  ) {
    const official = await this.official(barangayId, id);
    if (official.endedOn) throw new ConflictException(MESSAGES.council.seatEnded);
    if (official.term.status === 'PAST') throw new ConflictException(MESSAGES.council.pastTerm);
    const user = official.term.status === 'ACTIVE' ? official.user : null;
    if (user) {
      if (user.id === actor.id) throw new ForbiddenException(MESSAGES.users.self);
      if (user.role === 'SK_CHAIRPERSON' && actor.role !== 'SUPER_ADMIN') {
        throw new ForbiddenException(MESSAGES.users.chairpersonProtected);
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.councilOfficial.update({
        where: { id },
        data: { endedOn: toDate(input.endedOn), endReason: input.reason, updatedById: actor.id },
      });
      if (user) {
        await tx.user.update({
          where: { id: user.id },
          data:
            input.account === 'make-member'
              ? { role: 'KK_MEMBER', updatedById: actor.id }
              : { isActive: false, updatedById: actor.id },
        });
      }
      await this.audit.record(
        {
          action: 'council.official_ended',
          entity: 'CouncilOfficial',
          entityId: id,
          barangayId,
          actor,
          after: {
            endedOn: input.endedOn,
            reason: input.reason,
            account: user ? input.account : null,
          },
        },
        tx,
      );
    });
    if (user) await this.sessions.endAll(user.id);
  }

  async inviteOfficial(actor: AuthUser, barangayId: string, id: string) {
    const official = await this.official(barangayId, id);
    if (official.endedOn) throw new ConflictException(MESSAGES.council.seatEnded);
    if (official.term.status !== 'ACTIVE')
      throw new BadRequestException(MESSAGES.council.activeTermOnly);
    if (official.userId) throw new ConflictException(MESSAGES.council.accountLinked);
    if (!official.email) throw new BadRequestException(MESSAGES.council.emailNeeded);
    return this.invites.create(
      {
        barangayId,
        email: official.email,
        role: POSITION_ROLES[official.position],
        firstName: official.firstName,
        lastName: official.lastName,
        officialId: official.id,
      },
      actor,
    );
  }

  /**
   * The term handover. The active term becomes past and its open seats end; the
   * outgoing officials' accounts are deactivated (records stay), except those who
   * also sit in the new council. The incoming term becomes active; seated accounts
   * get their seat's role, and seats with only an email are invited.
   */
  async startTerm(actor: AuthUser, barangayId: string, termId: string) {
    const incoming = await this.term(barangayId, termId);
    if (incoming.status !== 'INCOMING') throw new ConflictException(MESSAGES.council.notIncoming);
    const today = manilaDate();
    if (today < fromDate(incoming.startsOn))
      throw new ConflictException(MESSAGES.council.tooEarly(fromDate(incoming.startsOn)));

    const now = new Date();
    const issued: IssuedInvite[] = [];
    const skipped: Array<{ officialId: string; reason: string }> = [];
    const result = await this.prisma.$transaction(async (tx) => {
      const active = await tx.councilTerm.findFirst({
        where: { barangayId, status: 'ACTIVE' },
        select: { id: true },
      });
      const seats = await tx.councilOfficial.findMany({
        where: { termId, endedOn: null },
        select: {
          id: true,
          position: true,
          userId: true,
          email: true,
          firstName: true,
          lastName: true,
        },
      });
      const staying = new Set(seats.map((s) => s.userId).filter((v): v is string => !!v));

      let deactivated: string[] = [];
      if (active) {
        const outgoing = await tx.councilOfficial.findMany({
          where: { termId: active.id, endedOn: null },
          select: { userId: true },
        });
        await tx.councilOfficial.updateMany({
          where: { termId: active.id, endedOn: null },
          data: { endedOn: toDate(today), endReason: 'Term ended', updatedById: actor.id },
        });
        deactivated = outgoing
          .map((o) => o.userId)
          .filter((v): v is string => !!v && !staying.has(v));
        await tx.user.updateMany({
          where: { id: { in: deactivated } },
          data: { isActive: false, updatedById: actor.id },
        });
        await tx.councilTerm.update({
          where: { id: active.id },
          data: { status: 'PAST', endedAt: now, updatedById: actor.id },
        });
      }
      await tx.councilTerm.update({
        where: { id: termId },
        data: { status: 'ACTIVE', startedAt: now, updatedById: actor.id },
      });

      // Open invites for council roles belong to the old council.
      await tx.invite.updateMany({
        where: {
          barangayId,
          acceptedAt: null,
          revokedAt: null,
          role: { in: ['SK_CHAIRPERSON', 'SK_SECRETARY', 'SK_TREASURER', 'SK_KAGAWAD'] },
        },
        data: { revokedAt: now },
      });

      let linked = 0;
      for (const seat of seats) {
        let userId = seat.userId;
        if (!userId && seat.email) {
          // Someone re-elected without a link: their account in this barangay is reused.
          const existing = await tx.user.findFirst({
            where: { email: seat.email, barangayId, archivedAt: null },
            select: { id: true },
          });
          if (existing) {
            userId = existing.id;
            await tx.councilOfficial.update({ where: { id: seat.id }, data: { userId } });
          }
        }
        if (userId) {
          const role = POSITION_ROLES[seat.position];
          await tx.user.update({
            where: { id: userId },
            data: { isActive: true, role, updatedById: actor.id },
          });
          linked++;
        }
      }
      // After every role is set, no two active accounts may hold one single seat.
      for (const seat of seats.filter((s) =>
        (SINGLE_SEAT_POSITIONS as readonly string[]).includes(s.position),
      )) {
        const role = POSITION_ROLES[seat.position];
        const holders = await tx.user.count({
          where: { barangayId, role, isActive: true, archivedAt: null },
        });
        if (holders > 1)
          throw new ConflictException(MESSAGES.users.seatTaken(POSITION_LABELS[seat.position]));
      }
      for (const seat of seats) {
        if (seat.userId || !seat.email) continue;
        const relinked = await tx.councilOfficial.findUnique({
          where: { id: seat.id },
          select: { userId: true },
        });
        if (relinked?.userId) continue;
        try {
          issued.push(
            await this.invites.issue(
              {
                barangayId,
                email: seat.email,
                role: POSITION_ROLES[seat.position],
                firstName: seat.firstName,
                lastName: seat.lastName,
                officialId: seat.id,
              },
              actor,
              tx,
            ),
          );
        } catch (error) {
          skipped.push({
            officialId: seat.id,
            reason: error instanceof Error ? error.message : String(error),
          });
        }
      }
      const summary = {
        previousTermId: active?.id ?? null,
        deactivated: deactivated.length,
        linked,
        invited: issued.length,
        skipped,
      };
      await this.audit.record(
        {
          action: 'council.term_started',
          entity: 'CouncilTerm',
          entityId: termId,
          barangayId,
          actor,
          after: summary,
        },
        tx,
      );
      return { summary, deactivated };
    });

    for (const userId of result.deactivated) await this.sessions.endAll(userId);
    let emailsSent = 0;
    for (const invite of issued) if (await this.invites.deliver(invite, actor)) emailsSent++;
    return { ...result.summary, emailsSent };
  }

  // ── Helpers ───────────────────────────────────────────────────────

  private async term(barangayId: string, id: string) {
    const term = await this.prisma.councilTerm.findFirst({ where: { id, barangayId } });
    if (!term) throw new NotFoundException(MESSAGES.common.notFound);
    return term;
  }

  private async official(barangayId: string, id: string) {
    const official = await this.prisma.councilOfficial.findFirst({
      where: { id, barangayId },
      select: { ...officialSelect, term: { select: { id: true, status: true } } },
    });
    if (!official) throw new NotFoundException(MESSAGES.common.notFound);
    return official;
  }

  private async assertSeatOpen(
    db: Db,
    termId: string,
    position: OfficialPosition,
    exceptId?: string,
  ) {
    const open = await db.councilOfficial.count({
      where: { termId, position, endedOn: null, id: exceptId ? { not: exceptId } : undefined },
    });
    if ((SINGLE_SEAT_POSITIONS as readonly string[]).includes(position) && open > 0) {
      throw new ConflictException(MESSAGES.council.seatTaken(POSITION_LABELS[position]));
    }
    if (position === 'KAGAWAD' && open >= MAX_KAGAWAD)
      throw new ConflictException(MESSAGES.council.tooManyKagawad);
  }

  private async linkable(db: Db, barangayId: string, termId: string, userId: string) {
    const user = await db.user.findFirst({
      where: {
        id: userId,
        barangayId,
        isActive: true,
        archivedAt: null,
        role: { in: [...SEATABLE_ROLES] },
      },
      select: { id: true, email: true, role: true, isActive: true },
    });
    if (!user) throw new BadRequestException(MESSAGES.council.accountNotHere);
    const seated = await db.councilOfficial.count({ where: { termId, userId, endedOn: null } });
    if (seated > 0) throw new ConflictException(MESSAGES.council.accountInUse);
    return user;
  }

  /** In the active term, a seat decides the account's role (e.g. a KK member appointed SK Secretary). */
  private async giveSeatRole(
    db: Db,
    actor: AuthUser,
    barangayId: string,
    user: { id: string; role: Role },
    position: OfficialPosition,
  ) {
    const role = POSITION_ROLES[position];
    if (user.role === role) return;
    if (user.id === actor.id) throw new ForbiddenException(MESSAGES.users.self);
    await this.seats.assertFree(barangayId, role, { userId: user.id }, db);
    await db.user.update({ where: { id: user.id }, data: { role, updatedById: actor.id } });
  }
}
