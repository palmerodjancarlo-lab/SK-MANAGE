import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@esk/db';
import type { CommitteeInput } from '@esk/validation';
import { MESSAGES, type updateCommitteeSchema } from '@esk/validation';
import type { z } from 'zod';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { AuditService } from '../../common/audit/audit.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';

const committeeSelect = {
  id: true,
  name: true,
  description: true,
  sortOrder: true,
  headUserId: true,
  head: { select: { id: true, firstName: true, lastName: true } },
  archivedAt: true,
  archiveReason: true,
} satisfies Prisma.CommitteeSelect;

/** SK committees and their heads, who are SK Kagawad (PROJECT_PLAN.md §5.2). */
@Injectable()
export class CommitteesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  list(barangayId: string) {
    return this.prisma.committee.findMany({
      where: { barangayId, archivedAt: null },
      select: committeeSelect,
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
  }

  async create(actor: AuthUser, barangayId: string, input: CommitteeInput) {
    await this.assertNameFree(barangayId, input.name);
    if (input.headUserId) await this.assertHead(barangayId, input.headUserId);
    return this.prisma.$transaction(async (tx) => {
      const committee = await tx.committee.create({
        data: {
          barangayId,
          name: input.name,
          description: input.description,
          headUserId: input.headUserId ?? null,
          sortOrder: await tx.committee.count({ where: { barangayId } }),
          createdById: actor.id,
        },
        select: committeeSelect,
      });
      await this.audit.record(
        {
          action: 'committee.created',
          entity: 'Committee',
          entityId: committee.id,
          barangayId,
          actor,
          after: input,
        },
        tx,
      );
      return committee;
    });
  }

  async update(
    actor: AuthUser,
    barangayId: string,
    id: string,
    input: z.output<typeof updateCommitteeSchema>,
  ) {
    const before = await this.find(barangayId, id);
    if (before.archivedAt) throw new ConflictException(MESSAGES.committees.archived);
    if (input.name && input.name.toLowerCase() !== before.name.toLowerCase())
      await this.assertNameFree(barangayId, input.name, id);
    if (input.headUserId) await this.assertHead(barangayId, input.headUserId);
    return this.prisma.$transaction(async (tx) => {
      const after = await tx.committee.update({
        where: { id },
        data: { ...input, updatedById: actor.id },
        select: committeeSelect,
      });
      await this.audit.record(
        {
          action: 'committee.updated',
          entity: 'Committee',
          entityId: id,
          barangayId,
          actor,
          before: {
            name: before.name,
            description: before.description,
            headUserId: before.headUserId,
          },
          after: input,
        },
        tx,
      );
      return after;
    });
  }

  async archive(actor: AuthUser, barangayId: string, id: string, reason: string) {
    const before = await this.find(barangayId, id);
    if (before.archivedAt) throw new ConflictException(MESSAGES.committees.archived);
    return this.prisma.$transaction(async (tx) => {
      const after = await tx.committee.update({
        where: { id },
        data: { archivedAt: new Date(), archivedById: actor.id, archiveReason: reason },
        select: committeeSelect,
      });
      await this.audit.record(
        {
          action: 'committee.archived',
          entity: 'Committee',
          entityId: id,
          barangayId,
          actor,
          after: { reason },
        },
        tx,
      );
      return after;
    });
  }

  async restore(actor: AuthUser, barangayId: string, id: string) {
    const before = await this.find(barangayId, id);
    if (!before.archivedAt) throw new ConflictException(MESSAGES.committees.notArchived);
    return this.prisma.$transaction(async (tx) => {
      const after = await tx.committee.update({
        where: { id },
        data: { archivedAt: null, archivedById: null, archiveReason: null, updatedById: actor.id },
        select: committeeSelect,
      });
      await this.audit.record(
        { action: 'committee.restored', entity: 'Committee', entityId: id, barangayId, actor },
        tx,
      );
      return after;
    });
  }

  private async find(barangayId: string, id: string) {
    const committee = await this.prisma.committee.findFirst({
      where: { id, barangayId },
      select: committeeSelect,
    });
    if (!committee) throw new NotFoundException(MESSAGES.common.notFound);
    return committee;
  }

  private async assertNameFree(barangayId: string, name: string, exceptId?: string) {
    const clash = await this.prisma.committee.findFirst({
      where: {
        barangayId,
        name: { equals: name, mode: 'insensitive' },
        id: exceptId ? { not: exceptId } : undefined,
      },
      select: { id: true },
    });
    if (clash) throw new ConflictException(MESSAGES.committees.duplicate);
  }

  private async assertHead(barangayId: string, userId: string) {
    const head = await this.prisma.user.findFirst({
      where: { id: userId, barangayId, role: 'SK_KAGAWAD', isActive: true, archivedAt: null },
      select: { id: true },
    });
    if (!head) throw new BadRequestException(MESSAGES.committees.headNotKagawad);
  }
}
