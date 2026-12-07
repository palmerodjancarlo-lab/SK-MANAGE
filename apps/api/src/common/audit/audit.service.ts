import { Injectable } from '@nestjs/common';
import type { Prisma } from '@esk/db';
import type { Role } from '@esk/types';
import { PrismaService } from '../../prisma/prisma.service.js';

/** Never written to Audit Logs, at any depth. */
const SECRET_KEYS = new Set([
  'passwordHash',
  'tokenHash',
  'codeHash',
  'bytes',
  'password',
  'newPassword',
  'currentPassword',
  'token',
  'code',
]);

export function sanitize(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined || value === null) return undefined;
  return JSON.parse(
    JSON.stringify(value, (key, v: unknown) => {
      if (SECRET_KEYS.has(key)) return undefined;
      if (typeof v === 'bigint') return v.toString();
      return v;
    }),
  ) as Prisma.InputJsonValue;
}

export interface AuditEntry {
  /** e.g. `user.password_changed`, `invite.accepted`. */
  action: string;
  entity: string;
  entityId?: string | null;
  barangayId?: string | null;
  actor?: { id: string; role: Role } | null;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
  userAgent?: string | null;
}

type Db = Pick<Prisma.TransactionClient, 'auditLog'>;

/**
 * Audit Logs (PROJECT_PLAN.md §5.17): who did what, with before/after values.
 * Call it inside the same transaction as the change, so neither is saved alone.
 */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(entry: AuditEntry, db: Db = this.prisma): Promise<void> {
    await db.auditLog.create({
      data: {
        action: entry.action,
        entity: entry.entity,
        entityId: entry.entityId ?? null,
        barangayId: entry.barangayId ?? null,
        actorId: entry.actor?.id ?? null,
        actorRole: entry.actor?.role ?? null,
        before: sanitize(entry.before),
        after: sanitize(entry.after),
        ip: entry.ip ?? null,
        userAgent: entry.userAgent ?? null,
      },
    });
  }
}
