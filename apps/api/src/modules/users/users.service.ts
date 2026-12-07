import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@esk/db';
import type { ArchiveReasonInput, UpdateUserInput } from '@esk/validation';
import { MESSAGES, type userListQuerySchema } from '@esk/validation';
import type { z } from 'zod';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { AuditService } from '../../common/audit/audit.service.js';
import { MailService } from '../../common/email/mail.service.js';
import { contains, listResponse, pageArgs } from '../../common/http/paginate.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CodesService } from '../auth/codes.service.js';
import { SessionService } from '../auth/session.service.js';
import { SeatsService } from './seats.service.js';

export const userSelect = {
  id: true,
  email: true,
  firstName: true,
  middleName: true,
  lastName: true,
  suffix: true,
  role: true,
  contactNumber: true,
  isActive: true,
  emailVerifiedAt: true,
  lockedUntil: true,
  createdAt: true,
  archivedAt: true,
  archivedById: true,
  archiveReason: true,
} satisfies Prisma.UserSelect;

type UserListQuery = z.output<typeof userListQuerySchema>;
const SORTABLE = new Set(['lastName', 'firstName', 'email', 'role', 'createdAt']);

/** Workspace accounts (PROJECT_PLAN.md §5.1 Admin). Nobody manages their own account here. */
@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly seats: SeatsService,
    private readonly audit: AuditService,
    private readonly sessions: SessionService,
    private readonly codes: CodesService,
    private readonly mail: MailService,
  ) {}

  async list(barangayId: string, query: UserListQuery) {
    const where: Prisma.UserWhereInput = {
      barangayId,
      role: query.role,
      ...(query.status === 'archived'
        ? { archivedAt: { not: null } }
        : { archivedAt: null, ...(query.status ? { isActive: query.status === 'active' } : {}) }),
      ...(query.search
        ? {
            OR: [
              { firstName: contains(query.search) },
              { lastName: contains(query.search) },
              { email: contains(query.search) },
            ],
          }
        : {}),
    };
    const sort = query.sort && SORTABLE.has(query.sort) ? query.sort : 'lastName';
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: userSelect,
        orderBy: [{ [sort]: query.sort ? query.order : 'asc' }, { id: 'asc' }],
        ...pageArgs(query),
      }),
      this.prisma.user.count({ where }),
    ]);
    return listResponse(rows, total, query);
  }

  async get(barangayId: string, id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, barangayId },
      select: userSelect,
    });
    if (!user) throw new NotFoundException(MESSAGES.users.notFound);
    return user;
  }

  async update(actor: AuthUser, barangayId: string, id: string, input: UpdateUserInput) {
    const before = await this.target(actor, barangayId, id);
    if (input.role && input.role !== before.role) {
      await this.seats.assertFree(barangayId, input.role, { userId: id });
    }
    return this.prisma.$transaction(async (tx) => {
      const after = await tx.user.update({
        where: { id },
        data: { ...input, updatedById: actor.id },
        select: userSelect,
      });
      await this.audit.record(
        {
          action: 'user.updated',
          entity: 'User',
          entityId: id,
          barangayId,
          actor,
          before: pick(before, input),
          after: pick(after, input),
        },
        tx,
      );
      return after;
    });
  }

  async setActive(actor: AuthUser, barangayId: string, id: string, active: boolean) {
    const before = await this.target(actor, barangayId, id);
    if (before.archivedAt) throw new ConflictException(MESSAGES.users.archived);
    if (before.isActive === active) {
      throw new ConflictException(
        active ? MESSAGES.users.alreadyActive : MESSAGES.users.alreadyInactive,
      );
    }
    if (active) await this.seats.assertFree(barangayId, before.role, { userId: id });

    const after = await this.prisma.$transaction(async (tx) => {
      const row = await tx.user.update({
        where: { id },
        data: { isActive: active, updatedById: actor.id },
        select: userSelect,
      });
      await this.audit.record(
        {
          action: active ? 'user.activated' : 'user.deactivated',
          entity: 'User',
          entityId: id,
          barangayId,
          actor,
          before: { isActive: before.isActive },
          after: { isActive: active },
        },
        tx,
      );
      return row;
    });
    if (!active) await this.sessions.endAll(id);
    return after;
  }

  async archive(actor: AuthUser, barangayId: string, id: string, input: ArchiveReasonInput) {
    const before = await this.target(actor, barangayId, id);
    if (before.archivedAt) throw new ConflictException(MESSAGES.users.archived);
    const after = await this.prisma.$transaction(async (tx) => {
      const row = await tx.user.update({
        where: { id },
        data: {
          archivedAt: new Date(),
          archivedById: actor.id,
          archiveReason: input.reason,
          isActive: false,
        },
        select: userSelect,
      });
      await this.audit.record(
        {
          action: 'user.archived',
          entity: 'User',
          entityId: id,
          barangayId,
          actor,
          after: { reason: input.reason },
        },
        tx,
      );
      return row;
    });
    await this.sessions.endAll(id);
    return after;
  }

  /** Restored accounts come back deactivated; activate them when they should sign in again. */
  async restore(actor: AuthUser, barangayId: string, id: string) {
    const before = await this.target(actor, barangayId, id);
    if (!before.archivedAt) throw new ConflictException(MESSAGES.users.notArchived);
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.user.update({
        where: { id },
        data: { archivedAt: null, archivedById: null, archiveReason: null, updatedById: actor.id },
        select: userSelect,
      });
      await this.audit.record(
        {
          action: 'user.restored',
          entity: 'User',
          entityId: id,
          barangayId,
          actor,
          before: { reason: before.archiveReason },
        },
        tx,
      );
      return row;
    });
  }

  /** Emails the account a password reset code (the same code as "Forgot password"). */
  async sendPasswordReset(actor: AuthUser, barangayId: string, id: string): Promise<void> {
    const user = await this.target(actor, barangayId, id);
    if (user.archivedAt) throw new ConflictException(MESSAGES.users.archived);
    const issued = (await this.codes.issue(id, 'RESET_PASSWORD'))!;
    await this.mail.sendCode(user.email, 'RESET_PASSWORD', issued.code, issued.minutes);
    await this.audit.record({
      action: 'user.password_reset_sent',
      entity: 'User',
      entityId: id,
      barangayId,
      actor,
    });
  }

  /** The account an admin acts on: in the same barangay, not their own, and not the Chairperson's. */
  private async target(actor: AuthUser, barangayId: string, id: string) {
    const user = await this.get(barangayId, id);
    if (user.id === actor.id) throw new ForbiddenException(MESSAGES.users.self);
    if (user.role === 'SK_CHAIRPERSON' && actor.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException(MESSAGES.users.chairpersonProtected);
    }
    return user;
  }
}

/** The fields an update touched, for the Audit Logs. */
function pick<T extends object>(row: T, keys: object): Partial<T> {
  return Object.fromEntries(
    Object.keys(keys).map((k) => [k, (row as Record<string, unknown>)[k]]),
  ) as Partial<T>;
}
