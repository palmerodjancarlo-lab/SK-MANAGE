import type { Metadata } from 'next';
import { ComingSoon } from '@/components/shell/coming-soon';

export const metadata: Metadata = { title: 'Archive' };

export default function Page() {
  return (
    <ComingSoon
      title="Archive"
      description="Archived accounts and committees, kept for the record and restored from here."
    />
  );
}
