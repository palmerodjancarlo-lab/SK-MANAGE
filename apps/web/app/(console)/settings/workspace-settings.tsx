'use client';

import { workspaceKeys } from '@esk/api-client';
import { roleMay } from '@esk/permissions';
import type { Me } from '@esk/types';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { PageSkeleton, Require } from '@/components/shell/require';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { workspace } from '@/lib/api';
import { errorMessage } from '@/lib/forms';
import { DetailsSection } from './details-section';
import { ListsSection } from './lists-section';
import { MoneySection } from './money-section';
import { SealsSection } from './seals-section';

const PARTS = [
  { id: 'seals', label: 'Seals' },
  { id: 'details', label: 'Workspace details' },
  { id: 'budget', label: 'Money settings', permission: 'budget.settings.read' },
  { id: 'lists', label: 'Lists' },
] as const;

function Settings({ user }: { user: Me }) {
  const settings = useQuery({ queryKey: workspaceKeys.settings, queryFn: workspace.settings });
  const parts = PARTS.filter((p) => !('permission' in p) || roleMay(user.role, p.permission));
  const loaded = settings.data != null;

  // Links such as /settings#lists (from the Home checklist) arrive before the parts
  // exist; scroll once they do.
  useEffect(() => {
    if (!loaded || !window.location.hash) return;
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [loaded]);

  return (
    <>
      <PageHeader
        title="Settings"
        description={`The seals, details${roleMay(user.role, 'budget.settings.read') ? ', money settings' : ''} and lists of this workspace. Every change is kept in the Audit Logs.`}
      />
      <nav aria-label="Parts of Settings" className="mb-6 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {parts.map((p) => (
          <a key={p.id} href={`#${p.id}`}>
            {p.label}
          </a>
        ))}
      </nav>
      {settings.isPending && <PageSkeleton />}
      {settings.isError && <Notice tone="danger">{errorMessage(settings.error)}</Notice>}
      {settings.data && (
        <div className="space-y-6">
          <SealsSection user={user} seals={settings.data.seals} />
          <DetailsSection user={user} data={settings.data} />
          {roleMay(user.role, 'budget.settings.read') && (
            <MoneySection user={user} settings={settings.data.settings} />
          )}
          <ListsSection user={user} />
        </div>
      )}
    </>
  );
}

/** The workspace's Settings (PROJECT_PLAN.md §5.2); each part says who may change it. */
export function WorkspaceSettings() {
  return <Require permission="workspace.read">{(user) => <Settings user={user} />}</Require>;
}
