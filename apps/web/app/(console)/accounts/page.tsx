import type { Metadata } from 'next';
import { ComingSoon } from '@/components/shell/coming-soon';

export const metadata: Metadata = { title: 'Accounts' };

export default function Page() {
  return (
    <ComingSoon
      title="Accounts"
      description="Who can sign in to this workspace: invite officials, change positions, and deactivate or archive accounts."
    />
  );
}
