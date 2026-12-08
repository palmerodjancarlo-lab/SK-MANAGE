import type { Metadata } from 'next';
import { ComingSoon } from '@/components/shell/coming-soon';

export const metadata: Metadata = { title: 'Workspaces' };

export default function Page() {
  return (
    <ComingSoon
      title="Workspaces"
      description="Every barangay workspace and its status; suspend a workspace or make it active again."
    />
  );
}
