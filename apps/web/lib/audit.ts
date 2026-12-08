/**
 * Audit Logs in words. The API records a code (e.g. `workspace.suspended`); people
 * read the label. Unknown codes show as they are, so nothing is ever hidden.
 */
export const ACTION_LABELS: Record<string, string> = {
  'onboarding.requested': 'Workspace requested',
  'onboarding.approved': 'Workspace request approved',
  'onboarding.rejected': 'Workspace request rejected',
  'workspace.suspended': 'Workspace suspended',
  'workspace.reactivated': 'Workspace made active again',
  'workspace.setup_completed': 'Setup finished',
  'settings.updated': 'Settings changed',
  'settings.budget_updated': 'Money settings changed',
  'seal.added': 'Seal uploaded',
  'seal.replaced': 'Seal replaced',
  'list.item_added': 'List item added',
  'list.item_renamed': 'List item renamed',
  'list.item_updated': 'List item changed',
  'list.item_removed': 'List item removed',
  'list.reordered': 'List reordered',
  'council.term_created': 'Council term added',
  'council.term_updated': 'Council term changed',
  'council.term_started': 'Council term started (handover)',
  'council.official_added': 'Official added',
  'council.official_appointed': 'Official appointed',
  'council.official_corrected': 'Official corrected',
  'council.official_ended': 'Official’s term ended',
  'committee.created': 'Committee added',
  'committee.updated': 'Committee changed',
  'committee.archived': 'Committee archived',
  'committee.restored': 'Committee restored',
  'invite.created': 'Invite sent',
  'invite.accepted': 'Invite accepted',
  'invite.revoked': 'Invite cancelled',
  'user.updated': 'Account changed',
  'user.profile_updated': 'Own details changed',
  'user.activated': 'Account activated',
  'user.deactivated': 'Account deactivated',
  'user.archived': 'Account archived',
  'user.restored': 'Account restored',
  'user.locked': 'Account locked after failed sign-ins',
  'user.email_verified': 'Email verified',
  'user.email_changed': 'Email changed',
  'user.password_changed': 'Password changed',
  'user.password_reset': 'Password reset with a code',
  'user.password_reset_sent': 'Password reset sent',
  'session.reuse_detected': 'Signed out everywhere: a copied sign-in was used',
};

export const actionLabel = (action: string) => ACTION_LABELS[action] ?? action;

/** The filter's areas: an action code starts with one of these. */
export const ACTION_AREAS: Array<{ value: string; label: string }> = [
  { value: 'onboarding.', label: 'Workspace requests' },
  { value: 'workspace.', label: 'Workspaces' },
  { value: 'settings.', label: 'Settings' },
  { value: 'seal.', label: 'Seals' },
  { value: 'list.', label: 'Lists' },
  { value: 'council.', label: 'Council' },
  { value: 'committee.', label: 'Committees' },
  { value: 'invite.', label: 'Invites' },
  { value: 'user.', label: 'Accounts' },
  { value: 'session.', label: 'Sign-ins' },
];
