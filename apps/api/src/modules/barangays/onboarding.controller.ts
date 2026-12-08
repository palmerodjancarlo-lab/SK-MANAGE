import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  MESSAGES,
  onboardingListQuerySchema,
  onboardingRequestSchema,
  rejectOnboardingSchema,
} from '@esk/validation';
import type { Response } from 'express';
import type { z } from 'zod';
import type { AuthUser, ClientInfo } from '../../common/auth/auth-user.js';
import { Client, CurrentUser, Permission, Public } from '../../common/auth/decorators.js';
import {
  checkUpload,
  MULTER_LIMITS,
  PROOF_UPLOAD,
  safeFileName,
} from '../../common/files/upload-rules.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { sendFile } from '../files/files.controller.js';
import { OnboardingService } from './onboarding.service.js';

/** Multipart forms send every field as a string; blank optional fields mean "not given". */
const withoutBlanks = (body: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(body ?? {}).filter(([, v]) => v !== ''));

@ApiTags('Onboarding')
@Controller()
export class OnboardingController {
  constructor(private readonly onboarding: OnboardingService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60 * 60_000 } })
  @Post('onboarding')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Ask to open a workspace for a barangay, with proof (oath or appointment).',
  })
  @UseInterceptors(FileInterceptor('proof', { limits: MULTER_LIMITS }))
  async submit(
    @Body() body: Record<string, unknown>,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Client() client: ClientInfo,
  ) {
    const input = new ZodValidationPipe(onboardingRequestSchema).transform(withoutBlanks(body));
    const mimeType = checkUpload(file, PROOF_UPLOAD, MESSAGES.onboarding.proofRequired);
    const proof = {
      bytes: file!.buffer,
      mimeType,
      fileName: safeFileName(file!.originalname, 'proof'),
    };
    return { data: await this.onboarding.submit(input, proof, client) };
  }

  @Permission('onboarding.review')
  @Get('admin/onboarding')
  @ApiTags('Admin: onboarding')
  list(
    @CurrentUser() actor: AuthUser,
    @Query(new ZodValidationPipe(onboardingListQuerySchema))
    query: z.output<typeof onboardingListQuerySchema>,
  ) {
    return this.onboarding.list(actor, query);
  }

  @Permission('onboarding.review')
  @Get('admin/onboarding/:id')
  async get(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return { data: await this.onboarding.detail(actor, id) };
  }

  @Permission('onboarding.review')
  @Post('admin/onboarding/:id/resend-invite')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Send the approval invite again with a new link (the old link stops working).',
  })
  async resendInvite(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return { data: await this.onboarding.resendInvite(actor, id) };
  }

  @Permission('onboarding.review')
  @Get('admin/onboarding/:id/proof')
  @ApiOperation({ summary: 'The proof file of a request (reviewers only).' })
  async proof(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Res() res: Response,
  ): Promise<void> {
    sendFile(res, await this.onboarding.proof(actor, id), 'private, no-store');
  }

  @Permission('onboarding.review')
  @Post('admin/onboarding/:id/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Create the workspace and invite the requester.' })
  async approve(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return { data: await this.onboarding.approve(actor, id) };
  }

  @Permission('onboarding.review')
  @Post('admin/onboarding/:id/reject')
  @HttpCode(HttpStatus.NO_CONTENT)
  async reject(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(rejectOnboardingSchema))
    body: z.output<typeof rejectOnboardingSchema>,
  ): Promise<void> {
    await this.onboarding.reject(actor, id, body.reason);
  }
}
