import { ConflictException, Injectable } from '@nestjs/common';
import { SEAL_KINDS, SEAL_LABELS } from '@esk/types';
import { MESSAGES } from '@esk/validation';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { AuditService } from '../../common/audit/audit.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';

export interface SetupStep {
  key: string;
  label: string;
  done: boolean;
  /** Needed before the setup can be finished. */
  required: boolean;
}

/** The setup wizard's checklist (PROJECT_PLAN.md §5.0), read from the workspace itself. */
@Injectable()
export class SetupService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async status(barangayId: string) {
    const [barangay, seals, activeTerm, sitios, invitesOrAccounts] = await Promise.all([
      this.prisma.barangay.findUniqueOrThrow({
        where: { id: barangayId },
        select: {
          setupCompletedAt: true,
          settings: { select: { fiscalYear: true, skFundAmount: true } },
        },
      }),
      this.prisma.seal.findMany({ where: { barangayId }, select: { kind: true } }),
      this.prisma.councilTerm.findFirst({
        where: { barangayId, status: 'ACTIVE' },
        select: { officials: { where: { endedOn: null }, select: { position: true } } },
      }),
      this.prisma.listItem.count({ where: { barangayId, listKey: 'SITIO', isHidden: false } }),
      this.prisma.user.count({
        where: { barangayId, archivedAt: null, role: { not: 'KK_MEMBER' } },
      }),
    ]);
    const have = new Set(seals.map((s) => s.kind));
    const steps: SetupStep[] = [
      ...SEAL_KINDS.map((kind) => ({
        key: `seal-${kind.toLowerCase()}`,
        label: `Upload the ${SEAL_LABELS[kind].toLowerCase()}`,
        done: have.has(kind),
        required: true,
      })),
      {
        key: 'council',
        label: 'Add the active council term and its SK Chairperson',
        done: !!activeTerm?.officials.some((o) => o.position === 'CHAIRPERSON'),
        required: true,
      },
      { key: 'sitios', label: 'List the sitios or puroks', done: sitios > 0, required: true },
      {
        key: 'fiscal-year',
        label: 'Set the fiscal year',
        done: !!barangay.settings?.fiscalYear,
        required: true,
      },
      {
        key: 'sk-fund',
        label: 'Enter the SK fund for the year',
        done: barangay.settings?.skFundAmount != null,
        required: false,
      },
      {
        key: 'officials',
        label: 'Invite the other officials',
        done: invitesOrAccounts > 1,
        required: false,
      },
    ];
    return {
      steps,
      completedAt: barangay.setupCompletedAt,
      canComplete: steps.every((s) => s.done || !s.required),
    };
  }

  async complete(actor: AuthUser, barangayId: string) {
    const current = await this.status(barangayId);
    if (current.completedAt) throw new ConflictException(MESSAGES.workspace.setupDone);
    const missing = current.steps.filter((s) => s.required && !s.done);
    if (missing.length > 0) {
      throw new ConflictException({
        message: `${MESSAGES.workspace.setupIncomplete} ${missing.map((s) => s.label.toLowerCase()).join('; ')}.`,
        errors: missing.map((s) => ({ path: s.key, message: s.label })),
      });
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.barangay.update({
        where: { id: barangayId },
        data: { setupCompletedAt: new Date() },
      });
      await this.audit.record(
        {
          action: 'workspace.setup_completed',
          entity: 'Barangay',
          entityId: barangayId,
          barangayId,
          actor,
        },
        tx,
      );
    });
    return this.status(barangayId);
  }
}
