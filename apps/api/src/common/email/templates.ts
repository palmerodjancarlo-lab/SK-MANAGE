import { ROLE_LABELS, type Role } from '@esk/types';
import type { OutgoingEmail } from './email-sender.js';

/** Plain emails: a short text version and the same words in simple HTML. */
function compose(
  to: string,
  subject: string,
  paragraphs: string[],
  action?: { label: string; url: string },
) {
  const text = [
    ...paragraphs,
    ...(action ? [`${action.label}: ${action.url}`] : []),
    '',
    '— e-SK Manage',
  ].join('\n\n');
  const escape = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const html = `<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;color:#1B2330;line-height:1.5;max-width:560px">
${paragraphs.map((p) => `<p>${escape(p)}</p>`).join('\n')}
${action ? `<p><a href="${escape(action.url)}" style="display:inline-block;background:#0038A8;color:#ffffff;padding:10px 16px;border-radius:6px;text-decoration:none">${escape(action.label)}</a></p><p style="font-size:12px;color:#5B6472">Or open this link: ${escape(action.url)}</p>` : ''}
<p style="font-size:12px;color:#5B6472">e-SK Manage</p></body></html>`;
  return { to, subject, text, html } satisfies OutgoingEmail;
}

export type CodePurpose = 'VERIFY_EMAIL' | 'RESET_PASSWORD' | 'CHANGE_EMAIL';

const CODE_TEXT: Record<CodePurpose, { subject: string; intro: string }> = {
  VERIFY_EMAIL: {
    subject: 'Your e-SK Manage verification code',
    intro: 'Use this code to verify your email address:',
  },
  RESET_PASSWORD: {
    subject: 'Your e-SK Manage password reset code',
    intro: 'Use this code to reset your password:',
  },
  CHANGE_EMAIL: {
    subject: 'Confirm your new e-SK Manage email',
    intro: 'Use this code to confirm this as the new email of your e-SK Manage account:',
  },
};

export function codeEmail(to: string, purpose: CodePurpose, code: string, minutes: number) {
  const { subject, intro } = CODE_TEXT[purpose];
  return compose(to, subject, [
    intro,
    code,
    `It is valid for ${minutes} minutes and works once. If you did not ask for it, ignore this email; your account has not changed.`,
  ]);
}

export function emailChangeNotice(to: string, newEmail: string) {
  return compose(to, 'Your e-SK Manage email is being changed', [
    `Someone signed in to your account asked to change its email to ${newEmail}.`,
    'If this was you, nothing else is needed. If not, change your password now and tell your SK Chairperson or workspace admin.',
  ]);
}

export function inviteEmail(
  to: string,
  invite: {
    role: Role;
    workspace: string | null;
    invitedBy: string | null;
    url: string;
    days: number;
  },
) {
  const where = invite.workspace ? ` for ${invite.workspace}` : '';
  return compose(
    to,
    `You are invited to e-SK Manage${where}`,
    [
      `${invite.invitedBy ?? 'An administrator'} invited you to e-SK Manage as ${ROLE_LABELS[invite.role]}${where}.`,
      `Open the link to set your password. It is valid for ${invite.days} days.`,
    ],
    { label: 'Accept the invite', url: invite.url },
  );
}

export function onboardingReceivedEmail(to: string, workspace: string) {
  return compose(to, 'We received your e-SK Manage request', [
    `Thank you. Your request to open an e-SK Manage workspace for ${workspace} was received.`,
    'A super administrator or your municipal admin will review it. You will get an email with an invite link once it is approved.',
  ]);
}

export function onboardingRejectedEmail(to: string, workspace: string, reason: string) {
  return compose(to, 'Your e-SK Manage request was not approved', [
    `Your request to open an e-SK Manage workspace for ${workspace} was not approved.`,
    `Reason: ${reason}`,
    'You can send a new request once the issue is fixed.',
  ]);
}
