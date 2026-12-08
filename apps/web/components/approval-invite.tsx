'use client';

import { adminKeys, type ApprovalInviteView } from '@esk/api-client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Stamp } from '@/components/ui/stamp';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { admin } from '@/lib/api';
import { formatManilaDate } from '@/lib/format';
import { errorMessage } from '@/lib/forms';

const STATE = {
  OPEN: { tone: 'info', label: 'Not accepted yet' },
  EXPIRED: { tone: 'warn', label: 'Link expired' },
  ACCEPTED: { tone: 'ok', label: 'Signed up' },
  CANCELLED: { tone: 'neutral', label: 'Cancelled' },
} as const;

function explain(invite: ApprovalInviteView) {
  switch (invite.state) {
    case 'OPEN':
      return `The link works until ${formatManilaDate(invite.expiresAt)}.`;
    case 'EXPIRED':
      return `The link stopped working on ${formatManilaDate(invite.expiresAt)}.`;
    case 'ACCEPTED':
      return `The account was created on ${formatManilaDate(invite.acceptedAt!)}.`;
    case 'CANCELLED':
      return 'Someone in the workspace cancelled this invite.';
  }
}

/**
 * The invite an approval sent to the requester, with "Send the invite again" while
 * it is open or expired: the first email may have failed, or the 7 days ran out.
 */
export function ApprovalInvite({
  requestId,
  email,
  invite,
}: {
  requestId: string;
  email: string;
  invite: ApprovalInviteView;
}) {
  const queryClient = useQueryClient();
  const resend = useMutation({
    mutationFn: () => admin.resendApprovalInvite(requestId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminKeys.all }),
  });
  const { tone, label } = STATE[invite.state];
  const canResend = invite.state === 'OPEN' || invite.state === 'EXPIRED';

  return (
    <section
      aria-labelledby="approval-invite"
      className="border-rule bg-surface rounded-panel space-y-3 border p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="approval-invite" className="text-base">
          Chairperson invite
        </h2>
        <Stamp tone={tone}>{label}</Stamp>
      </div>
      <p className="text-sm">
        Sent to <span className="wrap-break-word">{email}</span>.{' '}
        <span className="text-ink-muted tabular-nums">{explain(invite)}</span>
      </p>
      {resend.isSuccess &&
        (resend.data.emailSent ? (
          <Notice tone="ok">Sent again with a new link. The old link no longer works.</Notice>
        ) : (
          <Notice tone="warn">
            A new link was made, but the email could not be sent. Try again in a few minutes.
          </Notice>
        ))}
      {resend.isError && <Notice tone="danger">{errorMessage(resend.error)}</Notice>}
      {canResend && (
        <Button variant="secondary" disabled={resend.isPending} onClick={() => resend.mutate()}>
          {resend.isPending ? 'Sending…' : 'Send the invite again'}
        </Button>
      )}
    </section>
  );
}
