'use client';

import { adminKeys, type WorkspaceView } from '@esk/api-client';
import type { Me, WorkspaceStatus } from '@esk/types';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Require } from '@/components/shell/require';
import { WorkspaceStamp } from '@/components/status';
import { Button } from '@/components/ui/button';
import { columnsFor, DataTable, EmptyState } from '@/components/ui/data-table';
import { FilterTabs } from '@/components/ui/filter-tabs';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { admin } from '@/lib/api';
import { formatManilaDate } from '@/lib/format';
import { useListParams } from '@/lib/list-params';

const column = columnsFor<WorkspaceView>();

const where = (w: WorkspaceView) =>
  [w.municipality.name, w.municipality.province?.name ?? w.municipality.region.name]
    .filter(Boolean)
    .join(', ');

const COLUMNS = [
  column.accessor('name', {
    header: 'Barangay',
    cell: ({ row }) => <span className="font-medium">Barangay {row.original.name}</span>,
  }),
  column.display({
    id: 'place',
    header: 'City or municipality',
    cell: ({ row }) => where(row.original),
  }),
  column.accessor('setupCompletedAt', {
    header: 'Setup',
    cell: ({ getValue }) => {
      const done = getValue();
      return done ? (
        <span className="tabular-nums">Finished {formatManilaDate(done)}</span>
      ) : (
        <span className="text-ink-muted">Not finished</span>
      );
    },
  }),
  column.accessor('workspaceStatus', {
    header: 'Status',
    cell: ({ getValue }) => <WorkspaceStamp status={getValue()} />,
  }),
];

const STATUSES = [
  { value: undefined, label: 'All' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'SUSPENDED', label: 'Suspended' },
];

function SearchBox({ value, onSearch }: { value?: string; onSearch: (text?: string) => void }) {
  const [text, setText] = useState(value ?? '');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSearch(text.trim() || undefined);
  };
  return (
    <form role="search" onSubmit={submit} className="flex gap-2">
      <label className="relative min-w-0 flex-1 sm:w-72 sm:flex-none">
        <span className="sr-only">Barangay name</span>
        <Search
          aria-hidden
          className="text-ink-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
        />
        <Input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Barangay name"
          className="pl-9"
        />
      </label>
      <Button type="submit" variant="secondary">
        Search
      </Button>
    </form>
  );
}

function Workspaces({ user }: { user: Me }) {
  const { page, get, set } = useListParams();
  const status = get('status') as WorkspaceStatus | undefined;
  const search = get('search');
  const params = { page, status, search, order: 'asc' } as const;

  const list = useQuery({
    queryKey: adminKeys.workspaces(params),
    queryFn: () => admin.workspaces(params),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Workspaces"
        description={
          user.role === 'MUNICIPAL_ADMIN'
            ? 'The barangays of your municipality that have a workspace.'
            : 'Every barangay that has a workspace, active or suspended.'
        }
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterTabs
          label="Show workspaces"
          options={STATUSES}
          value={status}
          onChange={(value) => set({ status: value })}
        />
        <SearchBox key={search} value={search} onSearch={(text) => set({ search: text })} />
      </div>
      <DataTable
        label="Workspaces"
        columns={COLUMNS}
        rows={list.data?.data}
        meta={list.data?.meta}
        loading={list.isPending}
        error={list.error}
        rowHref={(w) => `/admin/workspaces/${w.id}`}
        onPage={(next) => set({ page: next })}
        phoneRow={(w) => (
          <>
            <span className="flex items-start justify-between gap-2">
              <span className="text-sm font-medium">Barangay {w.name}</span>
              <WorkspaceStamp status={w.workspaceStatus} />
            </span>
            <span className="text-ink-muted block text-xs">
              {where(w)} · {w.setupCompletedAt ? 'Setup finished' : 'Setup not finished'}
            </span>
          </>
        )}
        empty={
          search ? (
            <EmptyState title={`No workspace matches “${search}”.`}>
              Check the spelling, or clear the search to see every workspace.
            </EmptyState>
          ) : (
            <EmptyState title="No workspaces here yet.">
              A workspace opens when its request is approved under Requests.
            </EmptyState>
          )
        }
      />
    </>
  );
}

export function WorkspaceList() {
  return <Require permission="workspaces.read">{(user) => <Workspaces user={user} />}</Require>;
}
