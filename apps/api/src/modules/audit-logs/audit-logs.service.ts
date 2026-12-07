import { Injectable } from '@nestjs/common';
import type { Prisma } from '@esk/db';
import type { auditLogQuerySchema } from '@esk/validation';
import type { z } from 'zod';
import { listResponse, pageArgs } from '../../common/http/paginate.js';
import { PrismaService } from '../../prisma/prisma.service.js';

type AuditQuery = z.output<typeof auditLogQuerySchema>;

/** Manila midnight of a `YYYY-MM-DD`, as an instant. */
const manilaStart = (date: string) => new Date(`${date}T00:00:00+08:00`);

/** Audit Logs, read-only (PROJECT_PLAN.md §5.17). */
@Injectable()
export class AuditLogsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(barangayId: string | undefined, query: AuditQuery) {
    const where: Prisma.AuditLogWhereInput = {
      barangayId,
      action: query.action ? { startsWith: query.action } : undefined,
      entity: query.entity,
      actorId: query.actorId,
      createdAt:
        query.from || query.to
          ? {
              gte: query.from ? manilaStart(query.from) : undefined,
              lt: query.to ? new Date(manilaStart(query.to).getTime() + 86_400_000) : undefined,
            }
          : undefined,
    };
    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: [{ createdAt: query.order }, { id: 'desc' }],
        ...pageArgs(query),
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    const actorIds = [...new Set(rows.map((r) => r.actorId).filter((v): v is string => !!v))];
    const actors = await this.prisma.user.findMany({
      where: { id: { in: actorIds } },
      select: { id: true, firstName: true, lastName: true, email: true },
    });
    const byId = new Map(actors.map((a) => [a.id, a]));
    return listResponse(
      rows.map((row) => ({ ...row, actor: row.actorId ? (byId.get(row.actorId) ?? null) : null })),
      total,
      query,
    );
  }
}
