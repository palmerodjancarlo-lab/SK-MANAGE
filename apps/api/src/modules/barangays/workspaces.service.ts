import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@esk/db';
import { MESSAGES, type workspaceListQuerySchema } from '@esk/validation';
import type { z } from 'zod';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { AuditService } from '../../common/audit/audit.service.js';
import { contains, listResponse, pageArgs } from '../../common/http/paginate.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { OnboardingService } from './onboarding.service.js';

const workspaceSelect = {
  id: true,
  psgcCode: true,
  name: true,
  slug: true,
  workspaceStatus: true,
  setupCompletedAt: true,
  createdAt: true,
  municipality: {
    select: {
      id: true,
      name: true,
      province: { select: { name: true } },
      region: { select: { name: true } },
    },
  },
} satisfies Prisma.BarangaySelect;

/** Super and municipal admins' view of workspaces (PROJECT_PLAN.md §5.0 Municipal view). */
@Injectable()
export class WorkspacesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly onboarding: OnboardingService,
  ) {}

  async list(actor: AuthUser, query: z.output<typeof workspaceListQuerySchema>) {
    const where: Prisma.BarangayWhereInput = {
      workspaceStatus: query.status ?? { in: ['ACTIVE', 'SUSPENDED'] },
      municipalityId:
        actor.role === 'MUNICIPAL_ADMIN'
          ? (actor.municipalityId ?? '__none__')
          : query.municipalityId,
      name: query.search ? contains(query.search) : undefined,
    };
    const [rows, total] = await Promise.all([
      this.prisma.barangay.findMany({
        where,
        select: workspaceSelect,
        orderBy: [{ name: query.order }, { id: 'asc' }],
        ...pageArgs(query),
      }),
      this.prisma.barangay.count({ where }),
    ]);
    return listResponse(rows, total, query);
  }

  async get(actor: AuthUser, id: string) {
    const workspace = await this.prisma.barangay.findFirst({
      where: { id, workspaceStatus: { not: null } },
      select: workspaceSelect,
    });
    if (!workspace) throw new NotFoundException(MESSAGES.workspace.notFound);
    if (actor.role === 'MUNICIPAL_ADMIN' && workspace.municipality.id !== actor.municipalityId) {
      throw new ForbiddenException(MESSAGES.onboarding.otherMunicipality);
    }
    const [accounts, officials, request] = await Promise.all([
      this.prisma.user.count({ where: { barangayId: id, isActive: true, archivedAt: null } }),
      this.prisma.councilOfficial.count({
        where: { barangayId: id, endedOn: null, term: { status: 'ACTIVE' } },
      }),
      this.prisma.onboardingRequest.findFirst({
        where: { barangayId: id, status: 'APPROVED' },
        orderBy: { reviewedAt: 'desc' },
        select: { id: true, status: true, barangayId: true, requesterEmail: true },
      }),
    ]);
    return {
      ...workspace,
      activeAccounts: accounts,
      activeOfficials: officials,
      // The request that opened it, and whether its invite was accepted.
      onboarding: request
        ? {
            requestId: request.id,
            requesterEmail: request.requesterEmail,
            invite: await this.onboarding.inviteFor(request),
          }
        : null,
    };
  }

  /** Suspended workspaces are refused on every request until made active again. */
  async setStatus(actor: AuthUser, id: string, status: 'ACTIVE' | 'SUSPENDED', reason: string) {
    const workspace = await this.get(actor, id);
    if (status === 'SUSPENDED' && workspace.workspaceStatus === 'SUSPENDED') {
      throw new ConflictException(MESSAGES.workspace.alreadySuspended);
    }
    if (status === 'ACTIVE' && workspace.workspaceStatus !== 'SUSPENDED') {
      throw new ConflictException(MESSAGES.workspace.notSuspended);
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.barangay.update({ where: { id }, data: { workspaceStatus: status } });
      await this.audit.record(
        {
          action: status === 'SUSPENDED' ? 'workspace.suspended' : 'workspace.reactivated',
          entity: 'Barangay',
          entityId: id,
          barangayId: id,
          actor,
          before: { status: workspace.workspaceStatus },
          after: { status, reason },
        },
        tx,
      );
    });
    return this.get(actor, id);
  }
}
