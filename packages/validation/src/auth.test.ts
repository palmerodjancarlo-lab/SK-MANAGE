import { describe, expect, it } from 'vitest';
import {
  acceptInviteSchema,
  emailSchema,
  newPasswordSchema,
  formatPhMobile,
  phMobileSchema,
  resetPasswordSchema,
} from './auth.js';
import { MESSAGES } from './messages.js';

const firstError = (result: { success: boolean; error?: { issues: Array<{ message: string }> } }) =>
  result.error?.issues[0]?.message;

describe('emailSchema', () => {
  it('trims and lower-cases', () => {
    expect(emailSchema.parse('  Chair@Tawiran.TEST ')).toBe('chair@tawiran.test');
  });
  it('refuses a malformed address in plain words', () => {
    expect(firstError(emailSchema.safeParse('chair@'))).toBe(MESSAGES.fields.emailInvalid);
  });
});

describe('newPasswordSchema', () => {
  it('needs at least 12 characters', () => {
    expect(firstError(newPasswordSchema.safeParse('short-pass1'))).toBe(MESSAGES.password.tooShort);
    expect(newPasswordSchema.safeParse('twelve-chars').success).toBe(true);
  });
  it('refuses passwords bcrypt would cut (over 72 bytes)', () => {
    expect(newPasswordSchema.safeParse('a'.repeat(72)).success).toBe(true);
    expect(firstError(newPasswordSchema.safeParse('a'.repeat(73)))).toBe(MESSAGES.password.tooLong);
    // Multi-byte characters count by bytes: 25 × 3 bytes = 75.
    expect(newPasswordSchema.safeParse('₱'.repeat(25)).success).toBe(false);
  });
});

describe('resetPasswordSchema', () => {
  it('needs a 6-digit code', () => {
    const base = { email: 'a@b.test', newPassword: 'a long new password' };
    expect(resetPasswordSchema.safeParse({ ...base, code: ' 123456 ' }).success).toBe(true);
    expect(firstError(resetPasswordSchema.safeParse({ ...base, code: '12345a' }))).toBe(
      MESSAGES.fields.codeFormat,
    );
  });
});

describe('phMobileSchema', () => {
  it('stores numbers as 09XXXXXXXXX', () => {
    expect(phMobileSchema.parse('+63 917 123 4567')).toBe('09171234567');
    expect(phMobileSchema.parse('0917-123-4567')).toBe('09171234567');
    expect(phMobileSchema.parse('63 917 123 4567')).toBe('09171234567');
    expect(phMobileSchema.parse('(0917) 123.4567')).toBe('09171234567');
    expect(phMobileSchema.parse('917 123 4567')).toBe('09171234567');
  });
  it('refuses landlines, short and long numbers', () => {
    for (const bad of ['042 332 1234', '0917 123 456', '0917 123 45678', '0817 123 4567']) {
      expect(firstError(phMobileSchema.safeParse(bad))).toBe(MESSAGES.fields.phoneInvalid);
    }
  });
});

describe('formatPhMobile', () => {
  it('shows a stored number in groups', () => {
    expect(formatPhMobile('09171234567')).toBe('0917 123 4567');
    expect(formatPhMobile(null)).toBe('');
  });
});

describe('acceptInviteSchema', () => {
  it('drops empty optional names', () => {
    const parsed = acceptInviteSchema.parse({
      token: 'x'.repeat(43),
      firstName: ' Juan ',
      middleName: '',
      lastName: 'Dela Cruz',
      suffix: '',
      password: 'a long new password',
    });
    expect(parsed).toMatchObject({ firstName: 'Juan', middleName: undefined, suffix: undefined });
  });
});

describe('blank optional mobile numbers', () => {
  it('count as not given instead of failing', async () => {
    const { acceptInviteSchema, updateProfileSchema } = await import('./index.js');
    const invite = acceptInviteSchema.parse({
      token: 'x'.repeat(40),
      firstName: 'Ana',
      lastName: 'Cruz',
      contactNumber: '  ',
      password: 'a long enough password',
    });
    expect(invite.contactNumber).toBeUndefined();
    expect(updateProfileSchema.parse({ contactNumber: '' }).contactNumber).toBeNull();
    expect(updateProfileSchema.parse({ contactNumber: '0917 123 4567' }).contactNumber).toBe(
      '09171234567',
    );
    expect(updateProfileSchema.safeParse({ contactNumber: '12345' }).success).toBe(false);
  });
});
