import { EmailSendError, type EmailSender, type OutgoingEmail } from './email-sender.js';

const ENDPOINT = 'https://api.brevo.com/v3/smtp/email';
const TIMEOUT_MS = 10_000;

/** Brevo transactional email, from one verified sender address (no domain needed). */
export class BrevoEmailSender implements EmailSender {
  constructor(
    private readonly apiKey: string,
    private readonly from: { email: string; name: string },
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async send(email: OutgoingEmail): Promise<void> {
    let response: Response;
    try {
      response = await this.fetchImpl(ENDPOINT, {
        method: 'POST',
        headers: {
          'api-key': this.apiKey,
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({
          sender: this.from,
          to: [{ email: email.to }],
          subject: email.subject,
          textContent: email.text,
          htmlContent: email.html,
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      throw new EmailSendError('Brevo could not be reached.', { cause: error });
    }
    if (!response.ok) {
      // Brevo's error body names the problem (e.g. unverified sender); it holds no secrets.
      const detail = await response.text().catch(() => '');
      throw new EmailSendError(
        `Brevo refused the email (${response.status}): ${detail.slice(0, 300)}`,
      );
    }
  }
}
