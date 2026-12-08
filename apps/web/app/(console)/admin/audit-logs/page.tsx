import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageSkeleton } from '@/components/shell/require';
import { AuditLogList } from './audit-log-list';

export const metadata: Metadata = { title: 'Audit Logs' };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AuditLogList />
    </Suspense>
  );
}
