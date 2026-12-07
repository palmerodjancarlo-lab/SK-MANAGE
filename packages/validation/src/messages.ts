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
  list: {
    pageMin: 'Page must be 1 or more.',
    limitRange: 'Show between 1 and 100 rows per page.',
    orderValue: 'Order must be "asc" or "desc".',
  },
} as const;
