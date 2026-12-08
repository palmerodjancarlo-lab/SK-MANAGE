import type { Metadata } from 'next';
import { ComingSoon } from '@/components/shell/coming-soon';

export const metadata: Metadata = { title: 'Request a workspace' };

export default function Page() {
  return (
    <ComingSoon
      title="Request a workspace"
      description="For an SK Chairperson whose barangay has no workspace yet: send the request with proof of office, and an administrator reviews it."
      back={{ href: '/login', label: 'Back to sign in' }}
    />
  );
}
