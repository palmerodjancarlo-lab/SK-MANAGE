import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Prisma } from '@esk/db';
import { listQuerySchema } from '@esk/validation';
import type { z } from 'zod';
import { Permission } from '../../common/auth/decorators.js';
import { contains, listResponse, pageArgs } from '../../common/http/paginate.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { PrismaService } from '../../prisma/prisma.service.js';

const accountSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  isActive: true,
  lockedUntil: true,
  createdAt: true,
  municipality: { select: { id: true, name: true, province: { select: { name: true } } } },
} satisfies Prisma.UserSelect;

/** The super administrators and municipal admins who have accounts. */
@ApiTags('Admin: accounts')
@Permission('system-users.read')
@Controller('admin/accounts')
export class SystemAccountsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Super administrators and municipal admins, by role then name.' })
  async list(
    @Query(new ZodValidationPipe(listQuerySchema)) query: z.output<typeof listQuerySchema>,
  ) {
    const search = query.search ? contains(query.search) : undefined;
    const where: Prisma.UserWhereInput = {
      role: { in: ['SUPER_ADMIN', 'MUNICIPAL_ADMIN'] },
      archivedAt: null,
      OR: search ? [{ firstName: search }, { lastName: search }, { email: search }] : undefined,
    };
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: accountSelect,
        orderBy: [{ role: 'asc' }, { lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
        ...pageArgs(query),
      }),
      this.prisma.user.count({ where }),
    ]);
    return listResponse(rows, total, query);
  }
}
