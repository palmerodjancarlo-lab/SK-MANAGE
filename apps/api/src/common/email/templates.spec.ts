import { codeEmail, inviteEmail } from './templates.js';

describe('email templates', () => {
  it('puts the code and its lifetime in both versions', () => {
    const email = codeEmail('a@b.test', 'RESET_PASSWORD', '042517', 15);
    expect(email.text).toContain('042517');
    expect(email.text).toContain('15 minutes');
    expect(email.html).toContain('042517');
  });

  it('escapes names in the HTML version', () => {
    const email = inviteEmail('a@b.test', {
      role: 'SK_TREASURER',
      workspace: 'Barangay <Tawiran>',
      invitedBy: 'Juan "JD" Dela Cruz',
      url: 'https://esk.example/invite/abc',
      days: 7,
    });
    expect(email.html).toContain('Barangay &lt;Tawiran&gt;');
    expect(email.html).not.toContain('<Tawiran>');
    expect(email.text).toContain('as SK Treasurer for Barangay <Tawiran>');
    expect(email.text).toContain('https://esk.example/invite/abc');
  });
});
