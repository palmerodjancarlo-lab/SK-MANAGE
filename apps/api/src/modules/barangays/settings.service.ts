import { Injectable, NotFoundException } from '@nestjs/common';
import type { BudgetSettingsInput, WorkspaceSettingsInput } from '@esk/validation';
import { MESSAGES } from '@esk/validation';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { AuditService } from '../../common/audit/audit.service.js';
import { plainValue } from '../../common/http/money.js';
import { PrismaService } from '../../prisma/prisma.service.js';

export const sealUrl = (fileId: string) => `/api/v1/files/${fileId}`;

/** Workspace settings (PROJECT_PLAN.md §5.2). Budget limits are defaults to verify with DBM/DILG. */
@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async get(barangayId: string) {
    const barangay = await this.prisma.barangay.findUnique({
      where: { id: barangayId },
      select: {
        id: true,
        psgcCode: true,
        name: true,
        slug: true,
        workspaceStatus: true,
        setupCompletedAt: true,
        municipality: {
          select: {
            name: true,
            province: { select: { name: true } },
            region: { select: { name: true } },
          },
        },
        settings: true,
        seals: { select: { kind: true, fileId: true, updatedAt: true } },
      },
    });
    if (!barangay?.settings) throw new NotFoundException(MESSAGES.workspace.notFound);
    const { settings, seals, municipality, ...workspace } = barangay;
    return {
      workspace: {
        ...workspace,
        municipality: municipality.name,
        province: municipality.province?.name ?? null,
        region: municipality.region.name,
      },
      // Money and percentages as 2-decimal strings ("250000.50", "25.00").
      settings: Object.fromEntries(
        Object.entries(settings).map(([key, value]) => [key, plainValue(value)]),
      ) as Record<keyof typeof settings, unknown>,
      seals: seals.map((s) => ({ ...s, url: sealUrl(s.fileId) })),
    };
  }

  async update(
    actor: AuthUser,
    barangayId: string,
    input: WorkspaceSettingsInput | BudgetSettingsInput,
    action: string,
  ) {
    const before = await this.prisma.workspaceSettings.findUnique({ where: { barangayId } });
    if (!before) throw new NotFoundException(MESSAGES.workspace.notFound);
    await this.prisma.$transaction(async (tx) => {
      const after = await tx.workspaceSettings.update({
        where: { barangayId },
        data: { ...input, updatedById: actor.id },
      });
      const keys = Object.keys(input) as Array<keyof typeof after>;
      await this.audit.record(
        {
          action,
          entity: 'WorkspaceSettings',
          entityId: before.id,
          barangayId,
          actor,
          before: Object.fromEntries(keys.map((k) => [k, plainValue(before[k])])),
          after: Object.fromEntries(keys.map((k) => [k, plainValue(after[k])])),
        },
        tx,
      );
    });
    return this.get(barangayId);
  }
}
