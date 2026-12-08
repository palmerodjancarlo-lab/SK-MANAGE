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
    const ids = (pick: (row: (typeof rows)[number]) => string | null) => [
      ...new Set(rows.map(pick).filter((v): v is string => !!v)),
    ];
    const [actors, barangays] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: ids((r) => r.actorId) } },
        select: { id: true, firstName: true, lastName: true, email: true },
      }),
      this.prisma.barangay.findMany({
        where: { id: { in: ids((r) => r.barangayId) } },
        select: { id: true, name: true, municipality: { select: { name: true } } },
      }),
    ]);
    const actorById = new Map(actors.map((a) => [a.id, a]));
    const barangayById = new Map(barangays.map((b) => [b.id, b]));
    return listResponse(
      rows.map((row) => ({
        ...row,
        actor: row.actorId ? (actorById.get(row.actorId) ?? null) : null,
        barangay: row.barangayId ? (barangayById.get(row.barangayId) ?? null) : null,
      })),
      total,
      query,
    );
  }
}
