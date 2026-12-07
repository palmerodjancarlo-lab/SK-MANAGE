import { Logger } from '@nestjs/common';
import type { EmailSender, OutgoingEmail } from './email-sender.js';

/** Development: prints the email (with its code or link) to the API log instead of sending it. */
export class ConsoleEmailSender implements EmailSender {
  private readonly logger = new Logger('Email');

  async send(email: OutgoingEmail): Promise<void> {
    this.logger.log(
      `\n── Email (not sent) ──\nTo: ${email.to}\nSubject: ${email.subject}\n\n${email.text}\n──────────────────────`,
    );
  }
}
