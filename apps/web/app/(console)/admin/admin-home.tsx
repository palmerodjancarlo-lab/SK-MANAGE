'use client';

import { adminKeys, type OnboardingRequestView } from '@esk/api-client';
import { roleMay } from '@esk/permissions';
import { POSITION_LABELS, type Me } from '@esk/types';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Circle } from 'lucide-react';
import Link from 'next/link';
import { Require } from '@/components/shell/require';
import { RequestStamp } from '@/components/status';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { admin } from '@/lib/api';
import { formatManilaDate, formatManilaLongDate, placeName } from '@/lib/format';
import { errorMessage } from '@/lib/forms';

const WAITING = { status: 'PENDING', limit: 5, order: 'asc' } as const;

function RequestRow({ request }: { request: OnboardingRequestView }) {
  return (
    <li>
      <Link
        href={`/admin/onboarding/${request.id}`}
        className="text-ink hover:bg-paper flex min-h-14 items-center gap-3 px-4 py-3 no-underline sm:px-5"
      >
        <Circle aria-hidden className="text-ink-muted size-5 shrink-0" strokeWidth={1.5} />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">Review: {placeName(request.barangay)}</span>
          <span className="text-ink-muted block text-xs">
            {request.requesterName}, {POSITION_LABELS[request.position]} · received{' '}
            {formatManilaDate(request.createdAt)}
          </span>
        </span>
        <span className="hidden sm:inline">
          <RequestStamp status="PENDING" />
        </span>
        <ChevronRight aria-hidden className="text-ink-muted size-4 shrink-0" />
      </Link>
    </li>
  );
}

function Waiting() {
  const requests = useQuery({
    queryKey: adminKeys.requests(WAITING),
    queryFn: () => admin.requests(WAITING),
  });
  const total = requests.data?.meta.total ?? 0;

  return (
    <section
      aria-labelledby="action-needed"
      className="border-rule bg-surface rounded-panel border"
    >
      <div className="border-rule flex items-baseline justify-between gap-3 border-b px-4 py-3 sm:px-5">
        <h2 id="action-needed" className="text-base">
          Action needed
        </h2>
        {total > 0 && (
          <span className="text-ink-muted shrink-0 text-sm">
            <span className="tabular-nums">{total}</span> waiting
          </span>
        )}
      </div>

      {requests.isPending && (
        <ul className="divide-rule divide-y" aria-busy="true" aria-label="Loading">
          {[0, 1].map((i) => (
            <li key={i} className="flex min-h-14 items-center gap-3 px-4 py-3 sm:px-5">
              <span className="bg-rule/60 size-5 rounded-full" />
              <span className="bg-rule/50 rounded-control h-4 w-72 max-w-[70%]" />
            </li>
          ))}
        </ul>
      )}
      {requests.isError && (
        <div className="p-4 sm:p-5">
          <Notice tone="danger">{errorMessage(requests.error)}</Notice>
        </div>
      )}
      {requests.data && total === 0 && (
        <div className="px-4 py-6 sm:px-5">
          <p className="text-sm font-medium">Nothing needs your action right now.</p>
          <p className="text-ink-muted mt-1 max-w-prose text-sm">
            When an SK asks to open a workspace, the request is listed here for you to check the
            proof and approve or reject it.
          </p>
        </div>
      )}
      {requests.data && total > 0 && (
        <ul className="divide-rule divide-y">
          {requests.data.data.map((request) => (
            <RequestRow key={request.id} request={request} />
          ))}
        </ul>
      )}
      {total > WAITING.limit && (
        <div className="border-rule border-t px-4 py-3 text-sm sm:px-5">
          <Link href="/admin/onboarding">
            See all <span className="tabular-nums">{total}</span> requests for review
          </Link>
        </div>
      )}
    </section>
  );
}

/** Counts come second and stay small (DESIGN_BRIEF.md §4). */
function WorkspaceCounts() {
  const active = useQuery({
    queryKey: adminKeys.workspaces({ status: 'ACTIVE', limit: 1 }),
    queryFn: () => admin.workspaces({ status: 'ACTIVE', limit: 1 }),
  });
  const suspended = useQuery({
    queryKey: adminKeys.workspaces({ status: 'SUSPENDED', limit: 1 }),
    queryFn: () => admin.workspaces({ status: 'SUSPENDED', limit: 1 }),
  });
  if (!active.data || !suspended.data) return null;
  return (
    <p className="text-ink-muted mt-6 text-sm">
      <span className="text-ink tabular-nums">{active.data.meta.total}</span> active{' '}
      {active.data.meta.total === 1 ? 'workspace' : 'workspaces'}
      {suspended.data.meta.total > 0 && (
        <>
          {' · '}
          <span className="text-ink tabular-nums">{suspended.data.meta.total}</span> suspended
        </>
      )}
      {' · '}
      <Link href="/admin/workspaces">See the list</Link>
    </p>
  );
}

function Home({ user }: { user: Me }) {
  return (
    <>
      <PageHeader
        title={`Good day, ${user.firstName}`}
        description={formatManilaLongDate(new Date())}
      />
      {roleMay(user.role, 'onboarding.review') && <Waiting />}
      <WorkspaceCounts />
    </>
  );
}

/** Home for super and municipal administrators: requests to review first. */
export function AdminHome() {
  return <Require permission="workspaces.read">{(user) => <Home user={user} />}</Require>;
}
