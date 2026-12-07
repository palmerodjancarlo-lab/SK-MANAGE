/**
 * Refusal and error messages, in one place (PROJECT_PLAN.md §7).
 *
 * Officials learn the system through these sentences, so keep them plain and
 * specific: say what was refused and what to do instead. Where the old system
 * had a message for the same rule, reuse its wording (see
 * legacy-handoff/LEGACY_HANDOFF.md §8). Add each module's messages in its phase.
 */
export const MESSAGES = {
  common: {
    validationFailed: 'Some details need fixing. Check the highlighted fields.',
    notFound: 'This record was not found. It may have been archived.',
    unauthorized: 'Please sign in to continue.',
    forbidden: 'Your role does not allow this action.',
    rateLimited: 'Too many attempts. Please wait a few minutes and try again.',
    serverError: 'Something went wrong on our side. Please try again.',
    databaseDown: 'The database is not reachable right now.',
  },
  auth: {
    signInFailed: 'The email or password is wrong.',
    locked: (minutes: number) =>
      `This account is locked after too many wrong passwords. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}, or reset your password.`,
    deactivated:
      'This account is deactivated. Ask your SK Chairperson or workspace admin to reactivate it.',
    workspaceNotActive:
      'Your barangay workspace is not active yet, or it is suspended. Contact your municipal admin.',
    sessionExpired: 'Your session has ended. Please sign in again.',
    passwordChanged: 'Your password was changed. Please sign in again.',
    codeSent:
      'If an account uses this email, we sent it a 6-digit code. It is valid for 15 minutes.',
    codeWrong: 'The code is wrong or has expired. Check the latest email or request a new code.',
    codeTooManyTries: 'Too many wrong codes. Request a new code.',
    codeWait: (seconds: number) => `Please wait ${seconds} seconds before asking for another code.`,
    emailSendFailed: 'We could not send the email. Please try again in a few minutes.',
    currentPasswordWrong: 'Your current password is wrong.',
    samePassword: 'Choose a password different from your current one.',
    emailTaken: 'Another account already uses this email.',
    sameEmail: 'This is already your email.',
    emailAlreadyVerified: 'Your email is already verified.',
    noEmailChange: 'There is no email change waiting for a code.',
    inviteInvalid:
      'This invite link is no longer valid. It may have expired, been used or been cancelled. Ask for a new invite.',
    inviteEmailHasAccount: 'An account with this email already exists. Sign in instead.',
  },
  password: {
    tooShort: 'Use at least 12 characters.',
    tooLong: 'Use at most 72 characters.',
    required: 'Enter your password.',
  },
  fields: {
    emailInvalid: 'Enter a valid email address.',
    codeFormat: 'Enter the 6-digit code.',
    required: 'This field is required.',
    nameTooLong: 'Use at most 100 characters.',
    phoneInvalid: 'Enter a mobile number like 0917 123 4567.',
  },
  list: {
    pageMin: 'Page must be 1 or more.',
    limitRange: 'Show between 1 and 100 rows per page.',
    orderValue: 'Order must be "asc" or "desc".',
  },
} as const;
