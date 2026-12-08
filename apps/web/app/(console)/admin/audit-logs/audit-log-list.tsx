'use client';

import { adminKeys, type AuditLogView } from '@esk/api-client';
import { ROLE_LABELS } from '@esk/types';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Require } from '@/components/shell/require';
import { columnsFor, DataTable, EmptyState } from '@/components/ui/data-table';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { admin } from '@/lib/api';
import { ACTION_AREAS, actionLabel } from '@/lib/audit';
import { formatManilaDateTime } from '@/lib/format';
import { useListParams } from '@/lib/list-params';

const column = columnsFor<AuditLogView>();

const who = (log: AuditLogView) =>
  log.actor ? `${log.actor.firstName} ${log.actor.lastName}` : 'e-SK Manage';

const COLUMNS = [
  column.accessor('createdAt', {
    header: 'When',
    cell: ({ getValue }) => (
      <span className="whitespace-nowrap tabular-nums">{formatManilaDateTime(getValue())}</span>
    ),
  }),
  column.accessor('action', {
    header: 'What happened',
    cell: ({ getValue }) => <span className="font-medium">{actionLabel(getValue())}</span>,
  }),
  column.display({
    id: 'actor',
    header: 'By',
    cell: ({ row }) => (
      <>
        <span className="block">{who(row.original)}</span>
        {row.original.actorRole && (
          <span className="text-ink-muted block text-xs">
            {ROLE_LABELS[row.original.actorRole]}
          </span>
        )}
      </>
    ),
  }),
  column.display({
    id: 'where',
    header: 'Where',
    cell: ({ row }) => <Where log={row.original} />,
  }),
];

function Where({ log }: { log: AuditLogView }) {
  if (!log.barangay) return <span className="text-ink-muted">System</span>;
  return (
    <>
      <span className="block">Barangay {log.barangay.name}</span>
      <span className="text-ink-muted block text-xs">{log.barangay.municipality.name}</span>
    </>
  );
}

function Json({ value }: { value: unknown }) {
  if (value == null) return <span className="text-ink-muted">Nothing recorded</span>;
  return (
    <pre className="border-rule bg-paper rounded-control mono-figures max-h-64 overflow-auto border p-3 text-xs whitespace-pre-wrap">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1">
      <dt className="text-ink-muted text-xs">{label}</dt>
      <dd className="text-sm wrap-break-word">{children}</dd>
    </div>
  );
}

function Entry({ log, onClose }: { log: AuditLogView | null; onClose: () => void }) {
  return (
    <Dialog open={log != null} onOpenChange={(open) => !open && onClose()}>
      {log && (
        <DialogContent
          title={actionLabel(log.action)}
          description={formatManilaDateTime(log.createdAt)}
          className="sm:max-w-2xl"
        >
          <dl className="space-y-4">
            <Item label="By">
              {who(log)}
              {log.actorRole && <>, {ROLE_LABELS[log.actorRole]}</>}
              {log.actor && <span className="text-ink-muted"> · {log.actor.email}</span>}
            </Item>
            <Item label="Record">
              <span className="mono-figures">
                {log.entity}
                {log.entityId && ` ${log.entityId}`}
              </span>
            </Item>
            <Item label="Action code">
              <span className="mono-figures">{log.action}</span>
            </Item>
            <Item label="Before">
              <Json value={log.before} />
            </Item>
            <Item label="After">
              <Json value={log.after} />
            </Item>
            {(log.ip || log.userAgent) && (
              <Item label="From">
                {log.ip && <span className="mono-figures">{log.ip}</span>}
                {log.userAgent && (
                  <span className="text-ink-muted block text-xs">{log.userAgent}</span>
                )}
              </Item>
            )}
          </dl>
        </DialogContent>
      )}
    </Dialog>
  );
}

function Logs() {
  const { page, get, set } = useListParams();
  const [open, setOpen] = useState<AuditLogView | null>(null);
  const action = get('action');
  const from = get('from');
  const to = get('to');
  const barangayId = get('barangayId');
  const params = { page, action, from, to, barangayId };
  const filtered = !!(action || from || to || barangayId);

  const list = useQuery({
    queryKey: adminKeys.auditLogs(params),
    queryFn: () => admin.auditLogs(params),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Audit Logs"
        description="Every change made in e-SK Manage, newest first: who did it, when and what changed. Nothing here can be edited."
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-3 lg:max-w-3xl">
        <Field label="Area">
          <Select value={action ?? ''} onChange={(e) => set({ action: e.target.value })}>
            <option value="">Everything</option>
            {ACTION_AREAS.map((area) => (
              <option key={area.value} value={area.value}>
                {area.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="From">
          <Input
            type="date"
            value={from ?? ''}
            max={to}
            onChange={(e) => set({ from: e.target.value })}
          />
        </Field>
        <Field label="To">
          <Input
            type="date"
            value={to ?? ''}
            min={from}
            onChange={(e) => set({ to: e.target.value })}
          />
        </Field>
      </div>
      {barangayId && (
        <p className="mb-4 flex items-center gap-2 text-sm">
          <span className="border-rule-strong bg-surface rounded-control inline-flex h-9 items-center gap-1 border pr-1 pl-3">
            {list.data?.data[0]?.barangay
              ? `Barangay ${list.data.data[0].barangay.name} only`
              : 'One workspace only'}
            <button
              type="button"
              aria-label="Show every workspace"
              onClick={() => set({ barangayId: undefined })}
              className="rounded-control hover:bg-paper inline-flex size-7 items-center justify-center"
            >
              <X aria-hidden className="size-4" />
            </button>
          </span>
        </p>
      )}
      <DataTable
        label="Audit Logs"
        columns={COLUMNS}
        rows={list.data?.data}
        meta={list.data?.meta}
        loading={list.isPending}
        error={list.error}
        onRowClick={setOpen}
        onPage={(next) => set({ page: next })}
        phoneRow={(log) => (
          <>
            <span className="block text-sm font-medium">{actionLabel(log.action)}</span>
            <span className="text-ink-muted block text-xs">
              {who(log)} ·{' '}
              <span className="tabular-nums">{formatManilaDateTime(log.createdAt)}</span>
            </span>
          </>
        )}
        empty={
          filtered ? (
            <EmptyState title="Nothing matches these filters.">
              Choose another area or widen the dates.
            </EmptyState>
          ) : (
            <EmptyState title="Nothing recorded yet.">
              Each approval, invite and change made in e-SK Manage is listed here as it happens.
            </EmptyState>
          )
        }
      />
      <Entry log={open} onClose={() => setOpen(null)} />
    </>
  );
}

export function AuditLogList() {
  return <Require permission="system-audit-logs.read">{() => <Logs />}</Require>;
}
