import type { Metadata } from 'next';
import { ComingSoon } from '@/components/shell/coming-soon';

export const metadata: Metadata = { title: 'Settings' };

export default function Page() {
  return (
    <ComingSoon
      title="Settings"
      description="The seals, sitios or puroks, document number formats, fiscal year and SK fund of this workspace."
    />
  );
}
