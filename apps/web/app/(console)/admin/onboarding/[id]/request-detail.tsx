'use client';

import { adminKeys, type ApprovalResult, type OnboardingRequestView } from '@esk/api-client';
import { POSITION_LABELS } from '@esk/types';
import { formatPhMobile } from '@esk/validation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApprovalInvite } from '@/components/approval-invite';
import { PageSkeleton, Require } from '@/components/shell/require';
import { RequestStamp } from '@/components/status';
import { Button } from '@/components/ui/button';
import { ConfirmDialog, ReasonDialog } from '@/components/ui/confirm-dialog';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { admin } from '@/lib/api';
import { formatManilaDate, formatManilaDateTime, placeName } from '@/lib/format';
import { errorMessage } from '@/lib/forms';

/** The proof file, shown in the page; reviewers only, so it is fetched with the token. */
function Proof({ request }: { request: OnboardingRequestView }) {
  const proof = useQuery({
    queryKey: adminKeys.proof(request.id),
    queryFn: () => admin.proof(request.id),
    enabled: request.proofFileId != null,
    staleTime: Infinity,
  });
  const url = useMemo(() => (proof.data ? URL.createObjectURL(proof.data) : null), [proof.data]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  const frame = 'border-rule bg-paper rounded-panel border';
  if (request.proofFileId == null) {
    return <Notice tone="warn">This request came without a proof file.</Notice>;
  }
  if (proof.isError) return <Notice tone="danger">{errorMessage(proof.error)}</Notice>;
  if (!url || !proof.data) {
    return <div className={`${frame} h-96`} aria-busy="true" aria-label="Loading the proof" />;
  }
  const isPdf = proof.data.type === 'application/pdf';
  return (
    <div className="space-y-2">
      {isPdf ? (
        <object data={url} type="application/pdf" className={`${frame} h-[32rem] w-full`}>
          <p className="p-4 text-sm">This browser can&apos;t show the PDF here. Open it instead.</p>
        </object>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- a private blob, not a site image
        <img
          src={url}
          alt="Proof sent with the request"
          className={`${frame} max-h-[32rem] w-full object-contain`}
        />
      )}
      <a
        href={url}
        target="_blank"
        rel="noopener"
        className="inline-flex items-center gap-1.5 text-sm"
      >
        Open in a new tab
        <ExternalLink aria-hidden className="size-3.5" />
      </a>
    </div>
  );
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-rule grid gap-0.5 border-b py-2.5 last:border-0">
      <dt className="text-ink-muted text-xs">{label}</dt>
      <dd className="text-sm wrap-break-word">{children}</dd>
    </div>
  );
}

function Details({ request }: { request: OnboardingRequestView }) {
  return (
    <dl className="border-rule bg-surface rounded-panel border px-4">
      <Item label="Barangay">{placeName(request.barangay)}</Item>
      <Item label="PSGC code">
        <span className="mono-figures">{request.barangay.psgcCode}</span>
      </Item>
      <Item label="Requested by">
        {request.requesterName}, {POSITION_LABELS[request.position]}
      </Item>
      <Item label="Email">
        <a href={`mailto:${request.requesterEmail}`}>{request.requesterEmail}</a>
      </Item>
      {request.requesterPhone && (
        <Item label="Mobile number">
          <span className="mono-figures">{formatPhMobile(request.requesterPhone)}</span>
        </Item>
      )}
      <Item label="Received">
        <span className="tabular-nums">{formatManilaDateTime(request.createdAt)}</span>
      </Item>
      <Item label="Message">
        {request.message ? (
          <span className="whitespace-pre-line">{request.message}</span>
        ) : (
          <span className="text-ink-muted">None</span>
        )}
      </Item>
      {request.reviewedAt && (
        <Item label={request.status === 'REJECTED' ? 'Rejected on' : 'Approved on'}>
          <span className="tabular-nums">{formatManilaDate(request.reviewedAt)}</span>
        </Item>
      )}
      {request.reviewNote && (
        <Item label="Reason">
          <span className="whitespace-pre-line">{request.reviewNote}</span>
        </Item>
      )}
    </dl>
  );
}

function Approved({ result, email }: { result: ApprovalResult; email: string }) {
  return result.emailSent ? (
    <Notice tone="ok" title="Workspace opened">
      An invite was sent to <strong>{email}</strong>. It works for 7 days.
    </Notice>
  ) : (
    <Notice tone="warn" title="Workspace opened, but the invite email was not sent">
      The invite exists, but the email to <strong>{email}</strong> could not be sent. Use Send the
      invite again below.
    </Notice>
  );
}

function Request({ id }: { id: string }) {
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<'approve' | 'reject' | null>(null);
  const [approved, setApproved] = useState<ApprovalResult | null>(null);
  const request = useQuery({ queryKey: adminKeys.request(id), queryFn: () => admin.request(id) });

  if (request.isPending) return <PageSkeleton />;
  if (request.isError) return <Notice tone="danger">{errorMessage(request.error)}</Notice>;
  const r = request.data;
  const refresh = () => queryClient.invalidateQueries({ queryKey: adminKeys.all });

  return (
    <>
      <Link
        href="/admin/onboarding"
        className="text-ink-muted mb-3 inline-flex items-center gap-1.5 text-sm no-underline hover:underline"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Requests
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            Barangay {r.barangay.name}
            <RequestStamp status={r.status} />
          </span>
        }
        description={`${r.barangay.municipality.name}${r.barangay.municipality.province ? `, ${r.barangay.municipality.province.name}` : ''} · received ${formatManilaDate(r.createdAt)}`}
        action={
          r.status === 'PENDING' && (
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button variant="danger" onClick={() => setDialog('reject')}>
                Reject
              </Button>
              <Button onClick={() => setDialog('approve')}>Approve</Button>
            </div>
          )
        }
      />

      {approved && (
        <div className="mb-6">
          <Approved result={approved} email={r.requesterEmail} />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="proof" className="min-w-0 space-y-3">
          <h2 id="proof" className="text-base">
            Proof
          </h2>
          <Proof request={r} />
        </section>
        <section aria-labelledby="details" className="space-y-3">
          <h2 id="details" className="text-base">
            Details
          </h2>
          <Details request={r} />
          {r.invite && (
            <ApprovalInvite requestId={r.id} email={r.requesterEmail} invite={r.invite} />
          )}
        </section>
      </div>

      <ConfirmDialog
        open={dialog === 'approve'}
        onOpenChange={(open) => setDialog(open ? 'approve' : null)}
        title="Approve this request?"
        confirmLabel="Approve and send invite"
        busyLabel="Approving…"
        onConfirm={async () => {
          setApproved(await admin.approve(r.id));
          await refresh();
        }}
      >
        <p>
          The workspace for <strong>{placeName(r.barangay)}</strong> opens, and{' '}
          <strong>{r.requesterName}</strong> gets an invite at {r.requesterEmail} to sign up as{' '}
          {POSITION_LABELS[r.position]}.
        </p>
      </ConfirmDialog>
      <ReasonDialog
        open={dialog === 'reject'}
        onOpenChange={(open) => setDialog(open ? 'reject' : null)}
        title="Reject this request?"
        description="The requester gets an email with the reason. They can send a new request."
        hint="Say what was missing or wrong, e.g. the proof is unreadable."
        confirmLabel="Reject request"
        busyLabel="Rejecting…"
        onConfirm={async (reason) => {
          await admin.reject(r.id, reason);
          await refresh();
        }}
      />
    </>
  );
}

function FromUrl() {
  const { id } = useParams<{ id: string }>();
  return <Request id={id} />;
}

/** One request to open a workspace: the proof beside the details, then approve or reject. */
export function RequestDetail() {
  return <Require permission="onboarding.review">{() => <FromUrl />}</Require>;
}
