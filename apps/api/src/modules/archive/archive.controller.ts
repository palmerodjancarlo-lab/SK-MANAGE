import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permission } from '../../common/auth/decorators.js';
import { WorkspaceId } from '../../common/workspace/workspace-id.decorator.js';
import { PrismaService } from '../../prisma/prisma.service.js';

/**
 * Archived records of the workspace (PROJECT_PLAN.md §5.16): who archived them,
 * when and why. Each module restores its own records. Later phases add their records here.
 */
@ApiTags('Workspace: archive')
@Controller('workspace/archive')
export class ArchiveController {
  constructor(private readonly prisma: PrismaService) {}

  @Permission('archive.read')
  @Get()
  @ApiOperation({ summary: 'Archived accounts and committees.' })
  async list(@WorkspaceId() barangayId: string) {
    const archived = { archivedAt: { not: null } };
    const [users, committees] = await Promise.all([
      this.prisma.user.findMany({
        where: { barangayId, ...archived },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
          archivedAt: true,
          archivedById: true,
          archiveReason: true,
        },
        orderBy: { archivedAt: 'desc' },
      }),
      this.prisma.committee.findMany({
        where: { barangayId, ...archived },
        select: { id: true, name: true, archivedAt: true, archivedById: true, archiveReason: true },
        orderBy: { archivedAt: 'desc' },
      }),
    ]);
    const byIds = [...users, ...committees]
      .map((r) => r.archivedById)
      .filter((v): v is string => !!v);
    const people = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(byIds)] } },
      select: { id: true, firstName: true, lastName: true },
    });
    const name = new Map(people.map((p) => [p.id, `${p.firstName} ${p.lastName}`]));
    const withName = <T extends { archivedById: string | null }>(row: T) => ({
      ...row,
      archivedByName: row.archivedById ? (name.get(row.archivedById) ?? null) : null,
    });
    return { data: { users: users.map(withName), committees: committees.map(withName) } };
  }
}
