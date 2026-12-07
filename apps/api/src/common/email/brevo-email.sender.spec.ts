import { BrevoEmailSender } from './brevo-email.sender.js';
import { EmailSendError } from './email-sender.js';

const email = { to: 'chair@tawiran.test', subject: 'Hello', text: 'Hi', html: '<p>Hi</p>' };

describe('BrevoEmailSender', () => {
  it('posts to the Brevo transactional endpoint with the API key header', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 201 }));
    await new BrevoEmailSender(
      'key-123',
      { email: 'sk@example.com', name: 'e-SK Manage' },
      fetchMock,
    ).send(email);

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(init.headers['api-key']).toBe('key-123');
    expect(JSON.parse(init.body)).toEqual({
      sender: { email: 'sk@example.com', name: 'e-SK Manage' },
      to: [{ email: 'chair@tawiran.test' }],
      subject: 'Hello',
      textContent: 'Hi',
      htmlContent: '<p>Hi</p>',
    });
  });

  it('turns a refusal into an EmailSendError with Brevo\u2019s reason', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response('{"message":"sender not valid"}', { status: 400 }));
    const send = new BrevoEmailSender('k', { email: 'a@b.c', name: 'n' }, fetchMock).send(email);
    await expect(send).rejects.toBeInstanceOf(EmailSendError);
    await expect(send).rejects.toThrow(/sender not valid/);
  });

  it('turns a network failure into an EmailSendError', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('fetch failed'));
    await expect(
      new BrevoEmailSender('k', { email: 'a@b.c', name: 'n' }, fetchMock).send(email),
    ).rejects.toBeInstanceOf(EmailSendError);
  });
});
