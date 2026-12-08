'use client';

import { adminKeys, type WorkspaceDetailView } from '@esk/api-client';
import { roleMay } from '@esk/permissions';
import type { Me } from '@esk/types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { ApprovalInvite } from '@/components/approval-invite';
import { PageSkeleton, Require } from '@/components/shell/require';
import { WorkspaceStamp } from '@/components/status';
import { Button } from '@/components/ui/button';
import { ReasonDialog } from '@/components/ui/confirm-dialog';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { admin } from '@/lib/api';
import { formatManilaDate } from '@/lib/format';
import { errorMessage } from '@/lib/forms';

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-rule grid gap-0.5 border-b py-2.5 last:border-0 sm:grid-cols-[12rem_1fr] sm:gap-4">
      <dt className="text-ink-muted text-sm">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

function Figure({ value, label }: { value: number; label: string }) {
  return (
    <div className="border-rule bg-surface rounded-panel border px-4 py-3">
      <p className="text-xl tabular-nums">{value}</p>
      <p className="text-ink-muted text-sm">{label}</p>
    </div>
  );
}

function Actions({ w, onChange }: { w: WorkspaceDetailView; onChange: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  if (w.workspaceStatus === 'ACTIVE') {
    return (
      <>
        <Button variant="danger" onClick={() => setOpen(true)}>
          Suspend workspace
        </Button>
        <ReasonDialog
          open={open}
          onOpenChange={setOpen}
          title={`Suspend Barangay ${w.name}?`}
          description="Nobody in this workspace can sign in until it is made active again. Its records stay as they are."
          hint="The Audit Logs keep the reason."
          confirmLabel="Suspend workspace"
          busyLabel="Suspending…"
          onConfirm={async (reason) => {
            await admin.suspend(w.id, reason);
            await onChange();
          }}
        />
      </>
    );
  }
  if (w.workspaceStatus === 'SUSPENDED') {
    return (
      <>
        <Button onClick={() => setOpen(true)}>Make active again</Button>
        <ReasonDialog
          open={open}
          onOpenChange={setOpen}
          title={`Make Barangay ${w.name} active again?`}
          description="Its officials can sign in again and carry on where they left off."
          hint="The Audit Logs keep the reason."
          tone="primary"
          confirmLabel="Make active again"
          busyLabel="Saving…"
          onConfirm={async (reason) => {
            await admin.reactivate(w.id, reason);
            await onChange();
          }}
        />
      </>
    );
  }
  return null;
}

function Workspace({ id, user }: { id: string; user: Me }) {
  const queryClient = useQueryClient();
  const workspace = useQuery({
    queryKey: adminKeys.workspace(id),
    queryFn: () => admin.workspace(id),
  });

  if (workspace.isPending) return <PageSkeleton />;
  if (workspace.isError) return <Notice tone="danger">{errorMessage(workspace.error)}</Notice>;
  const w = workspace.data;
  const refresh = () => queryClient.invalidateQueries({ queryKey: adminKeys.all });

  return (
    <>
      <Link
        href="/admin/workspaces"
        className="text-ink-muted mb-3 inline-flex items-center gap-1.5 text-sm no-underline hover:underline"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Workspaces
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            Barangay {w.name}
            <WorkspaceStamp status={w.workspaceStatus} />
          </span>
        }
        description={[
          w.municipality.name,
          w.municipality.province?.name,
          w.municipality.region.name,
        ]
          .filter(Boolean)
          .join(', ')}
        action={roleMay(user.role, 'workspaces.status') && <Actions w={w} onChange={refresh} />}
      />

      {w.workspaceStatus === 'SUSPENDED' && (
        <Notice tone="warn" className="mb-6">
          This workspace is suspended. Its officials can&apos;t sign in.
        </Notice>
      )}

      <div className="mb-6 grid max-w-xl grid-cols-2 gap-3">
        <Figure value={w.activeAccounts} label="active accounts" />
        <Figure value={w.activeOfficials} label="officials in office" />
      </div>

      <section aria-labelledby="about" className="max-w-3xl">
        <h2 id="about" className="mb-2 text-base">
          About
        </h2>
        <dl className="border-rule bg-surface rounded-panel border px-4">
          <Item label="PSGC code">
            <span className="mono-figures">{w.psgcCode}</span>
          </Item>
          <Item label="Web address name">
            {w.slug ? <span className="mono-figures">{w.slug}</span> : '—'}
          </Item>
          <Item label="Opened">
            <span className="tabular-nums">{formatManilaDate(w.createdAt)}</span>
          </Item>
          <Item label="Setup">
            {w.setupCompletedAt ? (
              <span className="tabular-nums">Finished {formatManilaDate(w.setupCompletedAt)}</span>
            ) : (
              <span className="text-ink-muted">Not finished yet</span>
            )}
          </Item>
        </dl>
        {w.onboarding?.invite && w.onboarding.invite.state !== 'ACCEPTED' && (
          <div className="mt-6">
            <ApprovalInvite
              requestId={w.onboarding.requestId}
              email={w.onboarding.requesterEmail}
              invite={w.onboarding.invite}
            />
          </div>
        )}
        {w.onboarding && (
          <p className="mt-4 text-sm">
            <Link href={`/admin/onboarding/${w.onboarding.requestId}`}>
              See the request that opened this workspace
            </Link>
          </p>
        )}
        {roleMay(user.role, 'system-audit-logs.read') && (
          <p className="mt-2 text-sm">
            <Link href={`/admin/audit-logs?barangayId=${w.id}`}>
              See this workspace&apos;s Audit Logs
            </Link>
          </p>
        )}
      </section>
    </>
  );
}

function FromUrl({ user }: { user: Me }) {
  const { id } = useParams<{ id: string }>();
  return <Workspace id={id} user={user} />;
}

/** One workspace: where it is, how far setup got, and suspend or reactivate. */
export function WorkspaceDetail() {
  return <Require permission="workspaces.read">{(user) => <FromUrl user={user} />}</Require>;
}
