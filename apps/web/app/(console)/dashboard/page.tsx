'use client';

import { useMe } from '@/components/shell/require';
import { PageHeader } from '@/components/ui/page-header';

/** Console home for officials. The setup checklist and action list arrive with the settings screens. */
export default function DashboardPage() {
  const user = useMe();
  if (!user) return null;
  return (
    <PageHeader
      title={`Good day, ${user.firstName}`}
      description={user.barangay ? `SK Barangay ${user.barangay.name}` : undefined}
    />
  );
}
