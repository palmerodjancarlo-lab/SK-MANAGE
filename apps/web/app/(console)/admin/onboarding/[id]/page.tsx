import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageSkeleton } from '@/components/shell/require';
import { RequestDetail } from './request-detail';

export const metadata: Metadata = { title: 'Request' };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RequestDetail />
    </Suspense>
  );
}
