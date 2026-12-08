import { z } from 'zod';
import { MESSAGES } from './messages.js';

/** bcrypt reads at most 72 bytes; longer passwords would be silently cut. */
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_BYTES = 72;
export const CODE_LENGTH = 6;

export const emailSchema = z
  .string({ error: MESSAGES.fields.emailInvalid })
  .trim()
  .toLowerCase()
  .max(254, MESSAGES.fields.emailInvalid)
  .pipe(z.email({ error: MESSAGES.fields.emailInvalid }));

/** A new password. Existing passwords are only checked for presence. */
export const newPasswordSchema = z
  .string({ error: MESSAGES.password.required })
  .min(PASSWORD_MIN_LENGTH, MESSAGES.password.tooShort)
  .refine((value) => new TextEncoder().encode(value).length <= PASSWORD_MAX_BYTES, {
    error: MESSAGES.password.tooLong,
  });

const currentPassword = z
  .string({ error: MESSAGES.password.required })
  .min(1, MESSAGES.password.required)
  .max(200, MESSAGES.password.required);

export const codeSchema = z
  .string({ error: MESSAGES.fields.codeFormat })
  .trim()
  .regex(/^\d{6}$/, MESSAGES.fields.codeFormat);

export const personNameSchema = z
  .string({ error: MESSAGES.fields.required })
  .trim()
  .min(1, MESSAGES.fields.required)
  .max(100, MESSAGES.fields.nameTooLong);

const optionalName = z
  .string()
  .trim()
  .max(100, MESSAGES.fields.nameTooLong)
  .optional()
  .transform((value) => value || undefined);

/**
 * Philippine mobile numbers (09XX XXX XXXX), always stored the same way: 11 digits,
 * 09XXXXXXXXX. Accepts +63 / 63 in front, a missing leading 0, and spaces, dashes,
 * dots or brackets between the digits.
 */
export const phMobileSchema = z
  .string()
  .trim()
  .transform((value) =>
    value
      .replace(/[\s\-.()]/g, '')
      .replace(/^\+?63(?=9)/, '0')
      .replace(/^(?=9\d{9}$)/, '0'),
  )
  .pipe(z.string().regex(/^09\d{9}$/, MESSAGES.fields.phoneInvalid));

/** A stored mobile number for reading: 09171234567 → 0917 123 4567. */
export function formatPhMobile(value: string | null | undefined): string {
  if (!value) return '';
  const parts = /^(09\d{2})(\d{3})(\d{4})$/.exec(value);
  return parts ? `${parts[1]} ${parts[2]} ${parts[3]}` : value;
}

/** A blank form field ('' or spaces) counts as not given: `empty` instead. */
export function blankAs<T extends z.ZodType>(schema: T, empty: null | undefined) {
  return z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? empty : value),
    schema,
  );
}

export const loginSchema = z.object({ email: emailSchema, password: currentPassword });
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({ email: emailSchema });
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  email: emailSchema,
  code: codeSchema,
  newPassword: newPasswordSchema,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const changePasswordSchema = z.object({
  currentPassword,
  newPassword: newPasswordSchema,
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const verifyCodeSchema = z.object({ code: codeSchema });
export type VerifyCodeInput = z.infer<typeof verifyCodeSchema>;

export const changeEmailSchema = z.object({ newEmail: emailSchema, password: currentPassword });
export type ChangeEmailInput = z.infer<typeof changeEmailSchema>;

export const acceptInviteSchema = z.object({
  token: z.string().trim().min(20).max(200),
  firstName: personNameSchema,
  middleName: optionalName,
  lastName: personNameSchema,
  suffix: z
    .string()
    .trim()
    .max(10, MESSAGES.fields.nameTooLong)
    .optional()
    .transform((value) => value || undefined),
  contactNumber: blankAs(phMobileSchema.optional(), undefined),
  password: newPasswordSchema,
});
export type AcceptInviteInput = z.infer<typeof acceptInviteSchema>;
