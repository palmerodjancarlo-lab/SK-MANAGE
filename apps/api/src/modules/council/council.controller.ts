import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  archiveReasonSchema,
  type ArchiveReasonInput,
  committeeSchema,
  type CommitteeInput,
  councilOfficialSchema,
  type CouncilOfficialInput,
  councilTermSchema,
  type CouncilTermInput,
  endOfficialSchema,
  updateCommitteeSchema,
  updateCouncilOfficialSchema,
  updateCouncilTermSchema,
} from '@esk/validation';
import type { z } from 'zod';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { CurrentUser, Permission } from '../../common/auth/decorators.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { WorkspaceId } from '../../common/workspace/workspace-id.decorator.js';
import { CommitteesService } from './committees.service.js';
import { CouncilService } from './council.service.js';

@ApiTags('Workspace: council')
@Controller('workspace')
export class CouncilController {
  constructor(
    private readonly council: CouncilService,
    private readonly committees: CommitteesService,
  ) {}

  @Permission('workspace.read')
  @Get('council/terms')
  @ApiOperation({ summary: 'Council terms (active, incoming, past) with their officials.' })
  async terms(@WorkspaceId() barangayId: string) {
    return { data: await this.council.terms(barangayId) };
  }

  @Permission('council.manage')
  @Post('council/terms')
  @ApiOperation({ summary: 'Add the active term (first setup) or the incoming term.' })
  async createTerm(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Body(new ZodValidationPipe(councilTermSchema)) body: CouncilTermInput,
  ) {
    return { data: await this.council.createTerm(actor, barangayId, body) };
  }

  @Permission('council.manage')
  @Patch('council/terms/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async updateTerm(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateCouncilTermSchema))
    body: z.output<typeof updateCouncilTermSchema>,
  ): Promise<void> {
    await this.council.updateTerm(actor, barangayId, id, body);
  }

  @Permission('council.manage')
  @Post('council/terms/:id/start')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Term handover: the incoming term becomes active.' })
  async startTerm(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Param('id') id: string,
  ) {
    return { data: await this.council.startTerm(actor, barangayId, id) };
  }

  @Permission('council.manage')
  @Post('council/terms/:id/officials')
  @ApiOperation({
    summary: 'Add a seat: elected or appointed, optionally linked to an account or invited.',
  })
  async addOfficial(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Param('id') termId: string,
    @Body(new ZodValidationPipe(councilOfficialSchema)) body: CouncilOfficialInput,
  ) {
    return { data: await this.council.addOfficial(actor, barangayId, termId, body) };
  }

  @Permission('council.manage')
  @Patch('council/officials/:id')
  @ApiOperation({ summary: "Correct an official's name, email, position or kind." })
  async updateOfficial(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateCouncilOfficialSchema))
    body: z.output<typeof updateCouncilOfficialSchema>,
  ) {
    return { data: await this.council.updateOfficial(actor, barangayId, id, body) };
  }

  @Permission('council.manage')
  @Post('council/officials/:id/end')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary:
      'End a seat, e.g. an appointment; the account is deactivated or made a KK member again.',
  })
  async endOfficial(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(endOfficialSchema)) body: z.output<typeof endOfficialSchema>,
  ): Promise<void> {
    await this.council.endOfficial(actor, barangayId, id, body);
  }

  @Permission('users.invite')
  @Post('council/officials/:id/invite')
  @ApiOperation({ summary: "Invite a seat's email to make its account." })
  async inviteOfficial(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Param('id') id: string,
  ) {
    return { data: await this.council.inviteOfficial(actor, barangayId, id) };
  }

  // ── Committees ────────────────────────────────────────────────────

  @Permission('workspace.read')
  @Get('committees')
  async listCommittees(@WorkspaceId() barangayId: string) {
    return { data: await this.committees.list(barangayId) };
  }

  @Permission('committee.manage')
  @Post('committees')
  async createCommittee(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Body(new ZodValidationPipe(committeeSchema)) body: CommitteeInput,
  ) {
    return { data: await this.committees.create(actor, barangayId, body) };
  }

  @Permission('committee.manage')
  @Patch('committees/:id')
  async updateCommittee(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateCommitteeSchema))
    body: z.output<typeof updateCommitteeSchema>,
  ) {
    return { data: await this.committees.update(actor, barangayId, id, body) };
  }

  @Permission('committee.manage')
  @Post('committees/:id/archive')
  @HttpCode(HttpStatus.OK)
  async archiveCommittee(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(archiveReasonSchema)) body: ArchiveReasonInput,
  ) {
    return { data: await this.committees.archive(actor, barangayId, id, body.reason) };
  }

  @Permission('committee.manage')
  @Post('committees/:id/restore')
  @HttpCode(HttpStatus.OK)
  async restoreCommittee(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Param('id') id: string,
  ) {
    return { data: await this.committees.restore(actor, barangayId, id) };
  }
}
