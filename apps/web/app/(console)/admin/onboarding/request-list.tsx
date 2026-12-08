'use client';

import { adminKeys, type OnboardingRequestView } from '@esk/api-client';
import { POSITION_LABELS, type OnboardingStatus } from '@esk/types';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Require } from '@/components/shell/require';
import { RequestStamp } from '@/components/status';
import { columnsFor, DataTable, EmptyState } from '@/components/ui/data-table';
import { FilterTabs } from '@/components/ui/filter-tabs';
import { PageHeader } from '@/components/ui/page-header';
import { admin } from '@/lib/api';
import { formatManilaDate } from '@/lib/format';
import { useListParams } from '@/lib/list-params';

const column = columnsFor<OnboardingRequestView>();

const COLUMNS = [
  column.accessor((r) => r.barangay.name, {
    id: 'barangay',
    header: 'Barangay',
    cell: ({ row }) => (
      <>
        <span className="block font-medium">Barangay {row.original.barangay.name}</span>
        <span className="text-ink-muted block text-xs">
          {[
            row.original.barangay.municipality.name,
            row.original.barangay.municipality.province?.name,
          ]
            .filter(Boolean)
            .join(', ')}
        </span>
      </>
    ),
  }),
  column.accessor('requesterName', {
    header: 'Requested by',
    cell: ({ row }) => (
      <>
        <span className="block">{row.original.requesterName}</span>
        <span className="text-ink-muted block text-xs">
          {POSITION_LABELS[row.original.position]}
        </span>
      </>
    ),
  }),
  column.accessor('createdAt', {
    header: 'Received',
    cell: ({ getValue }) => <span className="tabular-nums">{formatManilaDate(getValue())}</span>,
  }),
  column.accessor('status', {
    header: 'Status',
    cell: ({ getValue }) => <RequestStamp status={getValue()} />,
  }),
];

const STATUSES = [
  { value: 'PENDING', label: 'For review' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'ALL', label: 'All' },
];

const EMPTY: Record<string, { title: string; text: string }> = {
  PENDING: {
    title: 'No requests to review.',
    text: 'When an SK asks to open a workspace for their barangay, the request is listed here with its proof.',
  },
  APPROVED: {
    title: 'No approved requests yet.',
    text: 'Approving a request opens the workspace and sends an invite to the official who asked.',
  },
  REJECTED: {
    title: 'No rejected requests.',
    text: 'A rejected request keeps its reason here, so the next reviewer can see what happened.',
  },
  ALL: {
    title: 'No requests yet.',
    text: 'SKs request a workspace from the sign-in page. Each request shows up here.',
  },
};

function Requests() {
  const { page, get, set } = useListParams();
  const filter = get('status') ?? 'PENDING';
  const status = filter === 'ALL' ? undefined : (filter as OnboardingStatus);
  // The oldest request waiting is reviewed first; finished ones read newest first.
  const params = { page, status, order: status === 'PENDING' ? 'asc' : 'desc' } as const;

  const list = useQuery({
    queryKey: adminKeys.requests(params),
    queryFn: () => admin.requests(params),
    placeholderData: keepPreviousData,
  });
  const empty = EMPTY[filter] ?? EMPTY.ALL!;

  return (
    <>
      <PageHeader
        title="Requests"
        description="Requests from SKs to open a workspace. Check the proof, then approve or reject."
      />
      <div className="mb-4">
        <FilterTabs
          label="Show requests"
          options={STATUSES}
          value={filter}
          onChange={(value) => set({ status: value === 'PENDING' ? undefined : value })}
        />
      </div>
      <DataTable
        label="Requests to open a workspace"
        columns={COLUMNS}
        rows={list.data?.data}
        meta={list.data?.meta}
        loading={list.isPending}
        error={list.error}
        rowHref={(r) => `/admin/onboarding/${r.id}`}
        onPage={(next) => set({ page: next })}
        phoneRow={(r) => (
          <>
            <span className="flex items-start justify-between gap-2">
              <span className="text-sm font-medium">Barangay {r.barangay.name}</span>
              <RequestStamp status={r.status} />
            </span>
            <span className="text-ink-muted block text-xs">
              {r.barangay.municipality.name} · {r.requesterName} ·{' '}
              <span className="tabular-nums">{formatManilaDate(r.createdAt)}</span>
            </span>
          </>
        )}
        empty={<EmptyState title={empty.title}>{empty.text}</EmptyState>}
      />
    </>
  );
}

export function RequestList() {
  return <Require permission="onboarding.review">{() => <Requests />}</Require>;
}
