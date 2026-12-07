import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env.js';
import { BrevoEmailSender } from './brevo-email.sender.js';
import { ConsoleEmailSender } from './console-email.sender.js';
import { EMAIL_SENDER, type EmailSender } from './email-sender.js';
import { MailService } from './mail.service.js';

/** Chooses the email provider from EMAIL_PROVIDER (console outside production). */
@Global()
@Module({
  providers: [
    MailService,
    {
      provide: EMAIL_SENDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>): EmailSender => {
        if (config.get('EMAIL_PROVIDER', { infer: true }) === 'brevo') {
          return new BrevoEmailSender(config.get('EMAIL_API_KEY', { infer: true })!, {
            email: config.get('EMAIL_FROM', { infer: true })!,
            name: config.get('EMAIL_FROM_NAME', { infer: true }),
          });
        }
        return new ConsoleEmailSender();
      },
    },
  ],
  exports: [EMAIL_SENDER, MailService],
})
export class EmailModule {}
