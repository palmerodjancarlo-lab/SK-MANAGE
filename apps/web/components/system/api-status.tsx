'use client';

import { ApiError, useHealth } from '@esk/api-client';
import { Stamp } from '@/components/ui/stamp';
import { api } from '@/lib/api';
import { formatManilaDateTime } from '@/lib/format';

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-rule flex min-h-12 items-center justify-between gap-4 border-t px-4 py-2 first:border-t-0">
      <dt className="text-ink-muted text-sm">{label}</dt>
      <dd className="text-right text-sm">{children}</dd>
    </div>
  );
}

function SkeletonBar() {
  return <span aria-hidden className="rounded-stamp bg-rule block h-4 w-24 animate-pulse" />;
}

/** Live status of the API and database, from `GET /health`. */
export function ApiStatus() {
  const { data, error, isPending, refetch, isFetching } = useHealth(api);
  const apiError = error instanceof ApiError ? error : null;
  const apiReachable = !apiError || apiError.statusCode !== 0;

  return (
    <section
      aria-labelledby="status-heading"
      className="rounded-panel border-rule bg-surface border"
    >
      <header className="border-rule flex items-center justify-between gap-4 border-b px-4 py-3">
        <h2 id="status-heading" className="text-base">
          System status
        </h2>
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="rounded-control text-accent disabled:text-ink-muted h-9 px-2 text-sm hover:underline disabled:no-underline"
        >
          {isFetching ? 'Checking…' : 'Check again'}
        </button>
      </header>

      <dl aria-busy={isPending}>
        <Row label="API">
          {isPending ? (
            <SkeletonBar />
          ) : apiReachable ? (
            <Stamp tone="ok">Up</Stamp>
          ) : (
            <Stamp tone="danger">Not reachable</Stamp>
          )}
        </Row>
        <Row label="Database">
          {isPending ? (
            <SkeletonBar />
          ) : data?.database === 'up' ? (
            <Stamp tone="ok">Up</Stamp>
          ) : (
            <Stamp tone="danger">{apiReachable ? 'Down' : 'Unknown'}</Stamp>
          )}
        </Row>
        <Row label="Checked">
          {isPending ? (
            <SkeletonBar />
          ) : (
            <span className="tabular-nums">{formatManilaDateTime(data?.time ?? new Date())}</span>
          )}
        </Row>
      </dl>

      {apiError ? (
        <p role="status" className="border-rule text-danger border-t px-4 py-3 text-sm">
          {apiError.message}
        </p>
      ) : null}
    </section>
  );
}
