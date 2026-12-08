import type { Metadata } from 'next';
import { ComingSoon } from '@/components/shell/coming-soon';

export const metadata: Metadata = { title: 'Requests' };

export default function Page() {
  return (
    <ComingSoon
      title="Requests"
      description="Requests from SKs to open a workspace: check the proof, then approve or reject."
    />
  );
}
