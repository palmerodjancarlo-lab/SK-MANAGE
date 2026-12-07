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
  Req,
  Res,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  acceptInviteSchema,
  type AcceptInviteInput,
  changeEmailSchema,
  type ChangeEmailInput,
  changePasswordSchema,
  type ChangePasswordInput,
  forgotPasswordSchema,
  type ForgotPasswordInput,
  loginSchema,
  type LoginInput,
  MESSAGES,
  resetPasswordSchema,
  updateProfileSchema,
  type ResetPasswordInput,
  verifyCodeSchema,
  type VerifyCodeInput,
} from '@esk/validation';
import type { Request, Response } from 'express';
import type { z } from 'zod';
import type { AuthUser, ClientInfo } from '../../common/auth/auth-user.js';
import { Client, CurrentUser, Public, SignedIn } from '../../common/auth/decorators.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { AuthService, type SignedIn as SignedInResult } from './auth.service.js';
import { RefreshCookie } from './refresh-cookie.js';

/** Strict per-IP limit on endpoints that take passwords or codes (on top of the account lockout). */
const STRICT = { default: { limit: 10, ttl: 60_000 } };

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly cookie: RefreshCookie,
  ) {}

  @Public()
  @Throttle(STRICT)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sign in. Sets the refresh cookie and returns an access token.' })
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginInput,
    @Client() client: ClientInfo,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.respond(res, await this.auth.login(body, client));
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'New access token from the refresh cookie (the cookie is replaced).' })
  async refresh(
    @Req() req: Request,
    @Client() client: ClientInfo,
    @Res({ passthrough: true }) res: Response,
  ) {
    try {
      return this.respond(res, await this.auth.refresh(this.cookie.read(req), client));
    } catch (error) {
      this.cookie.clear(res);
      throw error;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Sign out this browser.' })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.logout(this.cookie.read(req));
    this.cookie.clear(res);
  }

  @SignedIn()
  @Get('me')
  @ApiOperation({ summary: 'The signed-in account and its workspace.' })
  async me(@CurrentUser() user: AuthUser) {
    return { data: await this.auth.me(user.id) };
  }

  @SignedIn()
  @Patch('me')
  @ApiOperation({ summary: 'Update your own name and contact number.' })
  async updateMe(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(updateProfileSchema)) body: z.output<typeof updateProfileSchema>,
    @Client() client: ClientInfo,
  ) {
    return { data: await this.auth.updateProfile(user, body, client) };
  }

  @Public()
  @Throttle(STRICT)
  @Post('password/forgot')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Email a reset code. Answers the same whether or not the email has an account.',
  })
  async forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordSchema)) body: ForgotPasswordInput,
  ) {
    await this.auth.forgotPassword(body.email);
    return { message: MESSAGES.auth.codeSent };
  }

  @Public()
  @Throttle(STRICT)
  @Post('password/reset')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Set a new password with the emailed code. Signs out every browser.' })
  async resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema)) body: ResetPasswordInput,
    @Client() client: ClientInfo,
  ): Promise<void> {
    await this.auth.resetPassword(body, client);
  }

  @SignedIn()
  @Throttle(STRICT)
  @Post('password/change')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Change password. Other browsers are signed out; this one gets a new session.',
  })
  async changePassword(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(changePasswordSchema)) body: ChangePasswordInput,
    @Client() client: ClientInfo,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.respond(res, await this.auth.changePassword(user, body, client));
  }

  @SignedIn()
  @Throttle(STRICT)
  @Post('email/verify/send')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Email a verification code to the account email.' })
  async sendVerification(@CurrentUser() user: AuthUser) {
    await this.auth.sendVerification(user);
    return { message: MESSAGES.auth.codeSent };
  }

  @SignedIn()
  @Throttle(STRICT)
  @Post('email/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify the account email with the code.' })
  async verifyEmail(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(verifyCodeSchema)) body: VerifyCodeInput,
    @Client() client: ClientInfo,
  ) {
    return { data: await this.auth.verifyEmail(user, body.code, client) };
  }

  @SignedIn()
  @Throttle(STRICT)
  @Post('email/change')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Start an email change: a code goes to the new address (valid 10 minutes).',
  })
  async requestEmailChange(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(changeEmailSchema)) body: ChangeEmailInput,
  ) {
    return { data: await this.auth.requestEmailChange(user, body) };
  }

  @SignedIn()
  @Throttle(STRICT)
  @Post('email/change/confirm')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Finish an email change with the code sent to the new address.' })
  async confirmEmailChange(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(verifyCodeSchema)) body: VerifyCodeInput,
    @Client() client: ClientInfo,
  ) {
    return { data: await this.auth.confirmEmailChange(user, body.code, client) };
  }

  @SignedIn()
  @Delete('email/change')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Cancel a pending email change.' })
  async cancelEmailChange(@CurrentUser() user: AuthUser): Promise<void> {
    await this.auth.cancelEmailChange(user);
  }

  @Public()
  @Throttle(STRICT)
  @Get('invites/:token')
  @ApiOperation({ summary: 'What an invite is for, before accepting it.' })
  async previewInvite(@Param('token') token: string) {
    return { data: await this.auth.previewInvite(token) };
  }

  @Public()
  @Throttle(STRICT)
  @Post('invites/accept')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept an invite: creates the account and signs in.' })
  async acceptInvite(
    @Body(new ZodValidationPipe(acceptInviteSchema)) body: AcceptInviteInput,
    @Client() client: ClientInfo,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.respond(res, await this.auth.acceptInvite(body, client));
  }

  private respond(res: Response, result: SignedInResult) {
    this.cookie.set(res, result.session.refreshToken, result.session.refreshExpiresAt);
    return {
      data: {
        accessToken: result.session.accessToken,
        expiresIn: result.session.expiresIn,
        user: result.user,
      },
    };
  }
}
