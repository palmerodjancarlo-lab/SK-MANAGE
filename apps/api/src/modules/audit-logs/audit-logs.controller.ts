import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { auditLogQuerySchema } from '@esk/validation';
import type { z } from 'zod';
import { Permission } from '../../common/auth/decorators.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { WorkspaceId } from '../../common/workspace/workspace-id.decorator.js';
import { AuditLogsService } from './audit-logs.service.js';

const queryPipe = new ZodValidationPipe(auditLogQuerySchema);

@ApiTags('Audit Logs')
@Controller()
export class AuditLogsController {
  constructor(private readonly logs: AuditLogsService) {}

  @Permission('audit-logs.read')
  @Get('workspace/audit-logs')
  @ApiOperation({
    summary: "The barangay's Audit Logs (filter by action prefix, entity, person, dates).",
  })
  list(
    @WorkspaceId() barangayId: string,
    @Query(queryPipe) query: z.output<typeof auditLogQuerySchema>,
  ) {
    return this.logs.list(barangayId, query);
  }

  @Permission('system-audit-logs.read')
  @Get('admin/audit-logs')
  @ApiOperation({
    summary: 'Audit Logs of every workspace and of system actions (?barangayId= to narrow).',
  })
  listAll(@Query(queryPipe) query: z.output<typeof auditLogQuerySchema>) {
    return this.logs.list(query.barangayId, query);
  }
}
