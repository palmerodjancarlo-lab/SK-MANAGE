import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Role } from '@esk/types';
import type { Env } from '../../config/env.js';
import { EMAIL_SENDER, type EmailSender } from './email-sender.js';
import {
  type CodePurpose,
  codeEmail,
  emailChangeNotice,
  inviteEmail,
  onboardingReceivedEmail,
  onboardingRejectedEmail,
} from './templates.js';

/** The emails the API sends. Links point at the first WEB_URL origin. */
@Injectable()
export class MailService {
  private readonly webUrl: string;

  constructor(
    @Inject(EMAIL_SENDER) private readonly sender: EmailSender,
    config: ConfigService<Env, true>,
  ) {
    this.webUrl = config.get('WEB_URL', { infer: true })[0] ?? 'http://localhost:3001';
  }

  sendCode(to: string, purpose: CodePurpose, code: string, minutes: number) {
    return this.sender.send(codeEmail(to, purpose, code, minutes));
  }

  sendEmailChangeNotice(to: string, newEmail: string) {
    return this.sender.send(emailChangeNotice(to, newEmail));
  }

  sendInvite(
    to: string,
    invite: {
      token: string;
      role: Role;
      workspace: string | null;
      invitedBy: string | null;
      days: number;
    },
  ) {
    const url = `${this.webUrl}/invite/${encodeURIComponent(invite.token)}`;
    return this.sender.send(inviteEmail(to, { ...invite, url }));
  }

  sendOnboardingReceived(to: string, workspace: string) {
    return this.sender.send(onboardingReceivedEmail(to, workspace));
  }

  sendOnboardingRejected(to: string, workspace: string, reason: string) {
    return this.sender.send(onboardingRejectedEmail(to, workspace, reason));
  }
}
