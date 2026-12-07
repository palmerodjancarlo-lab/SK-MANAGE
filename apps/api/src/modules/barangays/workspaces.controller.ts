import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { rejectOnboardingSchema, workspaceListQuerySchema } from '@esk/validation';
import type { z } from 'zod';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { CurrentUser, Permission } from '../../common/auth/decorators.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { WorkspacesService } from './workspaces.service.js';

const reasonPipe = new ZodValidationPipe(rejectOnboardingSchema);

@ApiTags('Admin: workspaces')
@Controller('admin/workspaces')
export class WorkspacesController {
  constructor(private readonly workspaces: WorkspacesService) {}

  @Permission('workspaces.read')
  @Get()
  list(
    @CurrentUser() actor: AuthUser,
    @Query(new ZodValidationPipe(workspaceListQuerySchema))
    query: z.output<typeof workspaceListQuerySchema>,
  ) {
    return this.workspaces.list(actor, query);
  }

  @Permission('workspaces.read')
  @Get(':id')
  async get(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return { data: await this.workspaces.get(actor, id) };
  }

  @Permission('workspaces.status')
  @Post(':id/suspend')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Suspend a workspace: its accounts are refused until it is reactivated.',
  })
  async suspend(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body(reasonPipe) body: { reason: string },
  ) {
    return { data: await this.workspaces.setStatus(actor, id, 'SUSPENDED', body.reason) };
  }

  @Permission('workspaces.status')
  @Post(':id/reactivate')
  @HttpCode(HttpStatus.OK)
  async reactivate(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body(reasonPipe) body: { reason: string },
  ) {
    return { data: await this.workspaces.setStatus(actor, id, 'ACTIVE', body.reason) };
  }
}
