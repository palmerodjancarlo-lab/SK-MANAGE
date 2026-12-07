import { ConflictException, Injectable } from '@nestjs/common';
import type { Prisma } from '@esk/db';
import { ROLE_LABELS, type Role } from '@esk/types';
import { MESSAGES } from '@esk/validation';
import { PrismaService } from '../../prisma/prisma.service.js';

/** Roles a barangay has one active account for at a time. */
export const SINGLE_ACCOUNT_ROLES: readonly Role[] = [
  'SK_CHAIRPERSON',
  'SK_SECRETARY',
  'SK_TREASURER',
];

type Db = Pick<Prisma.TransactionClient, 'user' | 'invite'>;

/**
 * One SK Chairperson, one SK Secretary and one SK Treasurer account per barangay:
 * an active account or an open invite holds the seat.
 */
@Injectable()
export class SeatsService {
  constructor(private readonly prisma: PrismaService) {}

  async assertFree(
    barangayId: string,
    role: Role,
    except: { userId?: string; email?: string } = {},
    db: Db = this.prisma,
  ): Promise<void> {
    if (!SINGLE_ACCOUNT_ROLES.includes(role)) return;
    const [account, invite] = await Promise.all([
      db.user.findFirst({
        where: {
          barangayId,
          role,
          isActive: true,
          archivedAt: null,
          id: except.userId ? { not: except.userId } : undefined,
        },
        select: { id: true },
      }),
      db.invite.findFirst({
        where: {
          barangayId,
          role,
          acceptedAt: null,
          revokedAt: null,
          expiresAt: { gt: new Date() },
          email: except.email ? { not: except.email } : undefined,
        },
        select: { id: true },
      }),
    ]);
    if (account || invite) throw new ConflictException(MESSAGES.users.seatTaken(ROLE_LABELS[role]));
  }
}
