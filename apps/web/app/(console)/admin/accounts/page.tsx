import type { Metadata } from 'next';
import { ComingSoon } from '@/components/shell/coming-soon';

export const metadata: Metadata = { title: 'System accounts' };

export default function Page() {
  return (
    <ComingSoon
      title="System accounts"
      description="Super administrators and municipal admins: invite them and see who has access."
    />
  );
}
