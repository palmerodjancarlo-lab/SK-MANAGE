'use client';

import type { ListMeta } from '@esk/types';
import {
  createColumnHelper,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowData,
} from '@tanstack/react-table';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { MouseEvent, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { errorMessage } from '@/lib/forms';
import { cn } from '@/lib/utils';

/** Server-paged lists need no client features: the API sorts, filters and pages. */
export const tableKit = tableFeatures({});
export type TableKit = typeof tableKit;
export const columnsFor = <T extends RowData>() => createColumnHelper<TableKit, T>();

const NO_ROWS: never[] = [];

interface DataTableProps<T extends RowData> {
  /** Read out to screen readers, e.g. "Requests to open a workspace". */
  label: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- columns mix value types
  columns: ColumnDef<TableKit, T, any>[];
  rows: T[] | undefined;
  meta?: ListMeta;
  loading: boolean;
  error?: unknown;
  /** Each row opens its detail page. */
  rowHref?: (row: T) => string;
  /** Or: each row opens something on this page, e.g. a dialog. */
  onRowClick?: (row: T) => void;
  /** The row on phones: the key fields, stacked (DESIGN_BRIEF.md §4). */
  phoneRow: (row: T) => ReactNode;
  /** What the list is for and what to do: empty states teach. */
  empty: ReactNode;
  onPage?: (page: number) => void;
}

/** Clicking anywhere on a row opens it, unless the click was on a link or button. */
function rowClick(open: (() => void) | undefined) {
  if (!open) return undefined;
  return (event: MouseEvent<HTMLTableRowElement>) => {
    if ((event.target as HTMLElement).closest('a, button, input, select, textarea')) return;
    open();
  };
}

/**
 * The main surface (DESIGN_BRIEF.md §4): a dense table with a sticky header on
 * desktop; on phones, list rows with the key fields that open the detail view.
 */
export function DataTable<T extends RowData>({
  label,
  columns,
  rows,
  meta,
  loading,
  error,
  rowHref,
  onRowClick,
  phoneRow,
  empty,
  onPage,
}: DataTableProps<T>) {
  const router = useRouter();
  const table = useTable({ features: tableKit, columns, data: rows ?? NO_ROWS });
  const bodyRows = table.getRowModel().rows;

  if (error != null) return <Notice tone="danger">{errorMessage(error)}</Notice>;

  return (
    <div className="border-rule bg-surface rounded-panel border">
      {/* Desktop and tablet: the table */}
      <table aria-label={label} className="hidden w-full border-collapse text-sm md:table">
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => (
                <th
                  key={header.id}
                  scope="col"
                  className="border-rule bg-surface text-ink-muted first:rounded-tl-panel last:rounded-tr-panel sticky top-14 z-10 h-10 border-b px-4 text-left text-xs font-medium tracking-wide uppercase lg:top-0"
                >
                  {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {loading &&
            [0, 1, 2, 3, 4].map((i) => (
              <tr key={`skeleton-${i}`} aria-hidden className="border-rule border-b last:border-0">
                {columns.map((_, c) => (
                  <td key={c} className="px-4 py-3.5">
                    <span className="bg-rule/50 rounded-control block h-4 w-3/4" />
                  </td>
                ))}
              </tr>
            ))}
          {!loading &&
            bodyRows.map((row) => {
              const href = rowHref?.(row.original);
              const open = href
                ? () => router.push(href)
                : onRowClick
                  ? () => onRowClick(row.original)
                  : undefined;
              return (
                <tr
                  key={row.id}
                  onClick={rowClick(open)}
                  className={cn(
                    'border-rule border-b align-top last:border-0',
                    open && 'hover:bg-paper cursor-pointer',
                  )}
                >
                  {row.getAllCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3">
                      <table.FlexRender cell={cell} />
                    </td>
                  ))}
                </tr>
              );
            })}
        </tbody>
      </table>

      {/* Phones: list rows */}
      <ul aria-label={label} className="divide-rule divide-y md:hidden">
        {loading &&
          [0, 1, 2, 3].map((i) => (
            <li key={`skeleton-${i}`} aria-hidden className="space-y-2 px-4 py-3.5">
              <span className="bg-rule/60 rounded-control block h-4 w-2/3" />
              <span className="bg-rule/40 rounded-control block h-3 w-1/2" />
            </li>
          ))}
        {!loading &&
          (rows ?? []).map((row, i) => {
            const href = rowHref?.(row);
            return (
              <li key={i}>
                {href ? (
                  <Link
                    href={href}
                    className="text-ink hover:bg-paper flex items-center gap-3 px-4 py-3 no-underline"
                  >
                    <div className="min-w-0 flex-1">{phoneRow(row)}</div>
                    <ChevronRight aria-hidden className="text-ink-muted size-4 shrink-0" />
                  </Link>
                ) : onRowClick ? (
                  <button
                    type="button"
                    onClick={() => onRowClick(row)}
                    className="hover:bg-paper flex w-full items-center gap-3 px-4 py-3 text-left"
                  >
                    <div className="min-w-0 flex-1">{phoneRow(row)}</div>
                    <ChevronRight aria-hidden className="text-ink-muted size-4 shrink-0" />
                  </button>
                ) : (
                  <div className="px-4 py-3">{phoneRow(row)}</div>
                )}
              </li>
            );
          })}
      </ul>

      {loading && <span className="sr-only">Loading</span>}
      {!loading && rows?.length === 0 && <div className="px-4 py-6 sm:px-5">{empty}</div>}
      {meta && onPage && <Pager meta={meta} onPage={onPage} />}
    </div>
  );
}

function Pager({ meta, onPage }: { meta: ListMeta; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(meta.total / meta.limit));
  if (meta.total === 0) return null;
  const first = (meta.page - 1) * meta.limit + 1;
  const last = Math.min(meta.page * meta.limit, meta.total);
  return (
    <nav
      aria-label="Pages"
      className="border-rule flex items-center justify-between gap-3 border-t px-4 py-2.5"
    >
      <p className="text-ink-muted text-sm">
        <span className="tabular-nums">
          {first}–{last}
        </span>{' '}
        of <span className="tabular-nums">{meta.total}</span>
      </p>
      {pages > 1 && (
        <div className="flex gap-2">
          <Button
            variant="secondary"
            disabled={meta.page <= 1}
            onClick={() => onPage(meta.page - 1)}
          >
            Previous
          </Button>
          <Button
            variant="secondary"
            disabled={meta.page >= pages}
            onClick={() => onPage(meta.page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </nav>
  );
}

/** Teaching empty state: what this list is for, in a sentence or two. */
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="space-y-1">
      <p className="text-sm font-medium">{title}</p>
      {children && <div className="text-ink-muted max-w-prose text-sm">{children}</div>}
    </div>
  );
}
