import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageSkeleton } from '@/components/shell/require';
import { WorkspaceList } from './workspace-list';

export const metadata: Metadata = { title: 'Workspaces' };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <WorkspaceList />
    </Suspense>
  );
}
