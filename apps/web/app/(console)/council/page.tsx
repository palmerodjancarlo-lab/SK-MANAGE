import type { Metadata } from 'next';
import { ComingSoon } from '@/components/shell/coming-soon';

export const metadata: Metadata = { title: 'Council' };

export default function Page() {
  return (
    <ComingSoon
      title="Council"
      description="The SK Chairperson and SK Kagawad of each term, their committees, and the handover to the incoming council."
    />
  );
}
