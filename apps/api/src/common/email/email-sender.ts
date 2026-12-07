/**
 * Sending email is behind this interface (PROJECT_PLAN.md §5.1). To switch
 * providers (e.g. to Resend once there is a domain), add one class that
 * implements it and choose it in email.module.ts.
 */
export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface EmailSender {
  send(email: OutgoingEmail): Promise<void>;
}

export const EMAIL_SENDER = Symbol('EMAIL_SENDER');

export class EmailSendError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'EmailSendError';
  }
}
