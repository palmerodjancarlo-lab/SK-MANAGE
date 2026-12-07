import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  archiveReasonSchema,
  type ArchiveReasonInput,
  bulkInviteSchema,
  inviteSchema,
  type InviteInput,
  MESSAGES,
  updateUserSchema,
  type UpdateUserInput,
  userListQuerySchema,
} from '@esk/validation';
import type { z } from 'zod';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { CurrentUser, Permission } from '../../common/auth/decorators.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { WorkspaceId } from '../../common/workspace/workspace-id.decorator.js';
import { InvitesService } from './invites.service.js';
import { UsersService } from './users.service.js';

@ApiTags('Workspace: accounts')
@Controller('workspace')
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly invites: InvitesService,
  ) {}

  @Permission('users.read')
  @Get('users')
  @ApiOperation({ summary: 'Accounts of the barangay (filter by role, status, search).' })
  list(
    @WorkspaceId() barangayId: string,
    @Query(new ZodValidationPipe(userListQuerySchema)) query: z.output<typeof userListQuerySchema>,
  ) {
    return this.users.list(barangayId, query);
  }

  @Permission('users.read')
  @Get('users/:id')
  async get(@WorkspaceId() barangayId: string, @Param('id') id: string) {
    return { data: await this.users.get(barangayId, id) };
  }

  @Permission('users.manage')
  @Patch('users/:id')
  @ApiOperation({ summary: "Correct an account's name, contact or position." })
  async update(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateUserSchema)) body: UpdateUserInput,
  ) {
    return { data: await this.users.update(actor, barangayId, id, body) };
  }

  @Permission('users.manage')
  @Post('users/:id/deactivate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Deactivate an account; it is signed out everywhere.' })
  async deactivate(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Param('id') id: string,
  ) {
    return { data: await this.users.setActive(actor, barangayId, id, false) };
  }

  @Permission('users.manage')
  @Post('users/:id/activate')
  @HttpCode(HttpStatus.OK)
  async activate(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Param('id') id: string,
  ) {
    return { data: await this.users.setActive(actor, barangayId, id, true) };
  }

  @Permission('users.manage')
  @Post('users/:id/archive')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Archive (remove) an account, with a reason. It can be restored.' })
  async archive(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(archiveReasonSchema)) body: ArchiveReasonInput,
  ) {
    return { data: await this.users.archive(actor, barangayId, id, body) };
  }

  @Permission('users.manage')
  @Post('users/:id/restore')
  @HttpCode(HttpStatus.OK)
  async restore(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Param('id') id: string,
  ) {
    return { data: await this.users.restore(actor, barangayId, id) };
  }

  @Permission('users.manage')
  @Post('users/:id/password-reset')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Email the account a password reset code.' })
  async passwordReset(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Param('id') id: string,
  ) {
    await this.users.sendPasswordReset(actor, barangayId, id);
    return { message: MESSAGES.auth.codeSent };
  }

  // ── Invites ─────────────────────────────────────────────────────────

  @Permission('users.read')
  @Get('invites')
  @ApiOperation({ summary: 'Open invites of the barangay.' })
  async listInvites(@WorkspaceId() barangayId: string) {
    return { data: await this.invites.listOpen({ barangayId }) };
  }

  @Permission('users.invite')
  @Post('invites')
  @ApiOperation({ summary: 'Invite one person by email.' })
  async invite(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Body(new ZodValidationPipe(inviteSchema)) body: InviteInput,
  ) {
    return { data: await this.invites.create({ ...body, barangayId }, actor) };
  }

  @Permission('users.invite')
  @Post('invites/bulk')
  @ApiOperation({ summary: 'Invite up to 30 people. Each row succeeds or fails on its own.' })
  async bulkInvite(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Body(new ZodValidationPipe(bulkInviteSchema)) body: z.output<typeof bulkInviteSchema>,
  ) {
    const seen = new Set<string>();
    const results = [];
    for (const row of body.invites) {
      if (seen.has(row.email)) {
        results.push({ email: row.email, ok: false, message: MESSAGES.users.bulkDuplicate });
        continue;
      }
      seen.add(row.email);
      try {
        const created = await this.invites.create({ ...row, barangayId }, actor);
        results.push({
          email: row.email,
          ok: true,
          inviteId: created.id,
          emailSent: created.emailSent,
        });
      } catch (error) {
        results.push({
          email: row.email,
          ok: false,
          message: error instanceof Error ? error.message : String(error),
        });
      }
    }
    return { data: results };
  }

  @Permission('users.invite')
  @Post('invites/:id/resend')
  @ApiOperation({ summary: 'Send a new link for an open invite; the old link stops working.' })
  async resend(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Param('id') id: string,
  ) {
    return { data: await this.invites.resend(id, actor, { barangayId }) };
  }

  @Permission('users.invite')
  @Delete('invites/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Cancel an open invite.' })
  async revoke(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Param('id') id: string,
  ) {
    await this.invites.revoke(id, actor, { barangayId });
  }
}
