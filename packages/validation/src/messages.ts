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
    directAccess:
      'Open e-SK Manage through its website. This address does not accept requests on its own.',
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
  workspace: {
    noWorkspace: 'This page is for barangay workspace accounts.',
    notFound: 'This workspace was not found.',
    numberFormat:
      'Use {NNN} for the running number; {YYYY} or {YY} may add the year. Example: SK-RES-{YYYY}-{NNN}.',
    setupIncomplete: 'Finish these steps first:',
    setupDone: 'The workspace setup is already finished.',
    alreadySuspended: 'This workspace is already suspended.',
    notSuspended: 'This workspace is not suspended.',
  },
  onboarding: {
    hasWorkspace: 'This barangay already has a workspace or a request waiting for review.',
    notPending: 'This request was already reviewed.',
    otherMunicipality: 'This request is for a barangay outside your municipality.',
    requesterHasAccount:
      "The requester's email already has an account. Ask them to use another email, or reject the request with that reason.",
    proofRequired: 'Attach proof, such as the oath of office or appointment, as a PDF or a photo.',
    chooseBarangay: 'Choose the barangay.',
    notApproved: 'Only an approved request has an invite to send.',
    alreadySignedUp: 'The official already signed up with this invite. There is nothing to send.',
  },
  files: {
    missing: 'Choose a file to upload.',
    tooLarge: (limit: string) => `The file is too large. The limit is ${limit}.`,
    wrongType: (types: string) => `This file type is not accepted. Use ${types}.`,
  },
  lists: {
    unknownList: 'There is no such list.',
    duplicate: 'This list already has an item with that name.',
    locked: 'Built-in items can be renamed or hidden, but not removed.',
    inUse: (count: number) =>
      `This item is used by ${count} record${count === 1 ? '' : 's'}. Hide it instead; it will stay on those records.`,
    reorderMismatch:
      'The new order must include every item of the list exactly once. Reload and try again.',
  },
  committees: {
    duplicate: 'There is already a committee with that name.',
    headNotKagawad: 'The head of a committee must be an active SK Kagawad of this barangay.',
    archived: 'This committee is archived. Restore it first.',
    notArchived: 'This committee is not archived.',
  },
  council: {
    activeExists: 'There is already an active term. Set up the next council as an incoming term.',
    incomingExists: 'There is already an incoming term. Edit it instead of adding another.',
    startsBeforeActive: 'The incoming term must start after the active term started.',
    datesOrder: 'The term must end after it starts.',
    pastTerm: 'Past terms cannot be changed.',
    notIncoming: 'Only an incoming term can be started.',
    tooEarly: (date: string) => `This term starts on ${date}. It can be started from that day.`,
    seatTaken: (position: string) => `This term already has an ${position}. End that seat first.`,
    tooManyKagawad: 'A term has at most 7 SK Kagawad.',
    seatEnded: 'This seat has already ended.',
    accountLinked: 'This seat already has an account.',
    accountInUse: 'This account already holds a seat in this term.',
    accountNotHere: 'Choose an active account of this barangay.',
    emailNeeded: 'Add an email to this seat before sending an invite.',
    activeTermOnly:
      'Invites and accounts follow the active term. For an incoming term they are sent at the handover.',
  },
  users: {
    notFound: 'This account was not found in your barangay.',
    self: 'Use My account for your own account. Another administrator changes your role or status.',
    chairpersonProtected:
      "Only a super administrator can change the SK Chairperson's account, apart from the term handover.",
    seatTaken: (label: string) =>
      `This barangay already has an active ${label} account or an open invite for one. Deactivate it or cancel the invite first.`,
    alreadyActive: 'This account is already active.',
    alreadyInactive: 'This account is already deactivated.',
    archived: 'This account is archived. Restore it first.',
    notArchived: 'This account is not archived.',
    inviteNotOpen: 'This invite was already accepted, cancelled or has expired.',
    inviteRoleNotAllowed: 'This role cannot be invited here.',
    bulkLimit: 'Invite at most 30 people at once.',
    bulkDuplicate: 'The same email appears more than once.',
    municipalityRequired: 'Choose the municipality this admin monitors.',
  },
  archive: {
    reason: 'Give a reason of at least 5 characters.',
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
    phoneInvalid: 'Enter an 11-digit mobile number in the format 09XX XXX XXXX.',
  },
  list: {
    pageMin: 'Page must be 1 or more.',
    limitRange: 'Show between 1 and 100 rows per page.',
    orderValue: 'Order must be "asc" or "desc".',
  },
} as const;
