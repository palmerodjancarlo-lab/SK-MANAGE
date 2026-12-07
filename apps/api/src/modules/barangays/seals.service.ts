import { Injectable } from '@nestjs/common';
import type { SealKind } from '@esk/db';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { AuditService } from '../../common/audit/audit.service.js';
import { FilesService } from '../../common/files/files.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { sealUrl } from './settings.service.js';

/** The barangay, SK and municipal seals for the four-seal letterhead (DESIGN_BRIEF.md). Public files. */
@Injectable()
export class SealsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: FilesService,
    private readonly audit: AuditService,
  ) {}

  async replace(
    actor: AuthUser,
    barangayId: string,
    kind: SealKind,
    upload: { bytes: Buffer; mimeType: string; fileName: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.seal.findUnique({
        where: { barangayId_kind: { barangayId, kind } },
      });
      const file = await this.files.save(
        { barangayId, purpose: 'seal', visibility: 'PUBLIC', createdById: actor.id, ...upload },
        tx,
      );
      const seal = await tx.seal.upsert({
        where: { barangayId_kind: { barangayId, kind } },
        create: { barangayId, kind, fileId: file.id, createdById: actor.id },
        update: { fileId: file.id, updatedById: actor.id },
        select: { kind: true, fileId: true, updatedAt: true },
      });
      // Old seal images are not records; the Audit Logs keep that a seal changed.
      if (current) await this.files.remove(current.fileId, tx);
      await this.audit.record(
        {
          action: current ? 'seal.replaced' : 'seal.added',
          entity: 'Seal',
          entityId: kind,
          barangayId,
          actor,
          before: current ? { fileId: current.fileId } : undefined,
          after: { fileId: file.id, fileName: upload.fileName },
        },
        tx,
      );
      return { ...seal, url: sealUrl(seal.fileId) };
    });
  }
}
