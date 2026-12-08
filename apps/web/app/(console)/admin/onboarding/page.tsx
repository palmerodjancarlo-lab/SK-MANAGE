import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageSkeleton } from '@/components/shell/require';
import { RequestList } from './request-list';

export const metadata: Metadata = { title: 'Requests' };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RequestList />
    </Suspense>
  );
}
