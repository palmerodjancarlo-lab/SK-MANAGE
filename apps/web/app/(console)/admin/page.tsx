'use client';

import { Require } from '@/components/shell/require';
import { PageHeader } from '@/components/ui/page-header';

/** Home for super and municipal administrators. */
export default function AdminHomePage() {
  return (
    <Require permission="workspaces.read">
      {(user) => <PageHeader title={`Good day, ${user.firstName}`} />}
    </Require>
  );
}
