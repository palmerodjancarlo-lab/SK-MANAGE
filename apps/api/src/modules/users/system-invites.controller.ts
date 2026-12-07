import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { MESSAGES, systemInviteSchema } from '@esk/validation';
import type { z } from 'zod';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { CurrentUser, Permission } from '../../common/auth/decorators.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { InvitesService } from './invites.service.js';

/** Super administrators invite other super administrators and municipal admins. */
@ApiTags('Admin: accounts')
@Permission('system-users.invite')
@Controller('admin/invites')
export class SystemInvitesController {
  constructor(
    private readonly invites: InvitesService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  async list() {
    return { data: await this.invites.listOpen({ barangayId: null }) };
  }

  @Post()
  @ApiOperation({ summary: 'Invite a super administrator or a municipal admin.' })
  async create(
    @CurrentUser() actor: AuthUser,
    @Body(new ZodValidationPipe(systemInviteSchema)) body: z.output<typeof systemInviteSchema>,
  ) {
    const municipalityId = body.role === 'MUNICIPAL_ADMIN' ? body.municipalityId! : null;
    if (
      municipalityId &&
      !(await this.prisma.municipality.findUnique({
        where: { id: municipalityId },
        select: { id: true },
      }))
    ) {
      throw new NotFoundException(MESSAGES.users.municipalityRequired);
    }
    return {
      data: await this.invites.create({ ...body, barangayId: null, municipalityId }, actor),
    };
  }

  @Post(':id/resend')
  async resend(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return { data: await this.invites.resend(id, actor, { barangayId: null }) };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revoke(@CurrentUser() actor: AuthUser, @Param('id') id: string): Promise<void> {
    await this.invites.revoke(id, actor, { barangayId: null });
  }
}
