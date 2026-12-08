'use client';

import { workspaceKeys, type SetupStatus, type SetupStep } from '@esk/api-client';
import { roleMay, rolesFor, type PermissionKey } from '@esk/permissions';
import { ROLE_LABELS, type Me } from '@esk/types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, Circle, CircleCheck } from 'lucide-react';
import Link from 'next/link';
import { SignedIn } from '@/components/shell/require';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Stamp } from '@/components/ui/stamp';
import { workspace } from '@/lib/api';
import { errorMessage } from '@/lib/forms';
import { formatManilaLongDate } from '@/lib/format';

/** Where each setup step gets done, and who may do it (packages/permissions). */
const STEP_PLACES: Record<string, { href: string; where: string; permission: PermissionKey }> = {
  'seal-barangay': {
    href: '/settings#seals',
    where: 'Settings · Seals',
    permission: 'seal.update',
  },
  'seal-sk': { href: '/settings#seals', where: 'Settings · Seals', permission: 'seal.update' },
  'seal-municipality': {
    href: '/settings#seals',
    where: 'Settings · Seals',
    permission: 'seal.update',
  },
  council: { href: '/council', where: 'Council', permission: 'council.manage' },
  sitios: { href: '/settings#lists', where: 'Settings · Lists', permission: 'list.manage' },
  'fiscal-year': {
    href: '/settings#budget',
    where: 'Settings · Budget',
    permission: 'budget.settings.update',
  },
  'sk-fund': {
    href: '/settings#budget',
    where: 'Settings · Budget',
    permission: 'budget.settings.update',
  },
  officials: { href: '/accounts', where: 'Accounts', permission: 'users.invite' },
};

/** "the SK Chairperson or the SK Treasurer" */
function whoMay(permission: PermissionKey): string {
  const names = rolesFor(permission)
    .filter((role) => role !== 'SUPER_ADMIN')
    // Mid-sentence: "the SK Treasurer", but "the workspace administrator".
    .map((role) => {
      const label = ROLE_LABELS[role];
      return `the ${label.startsWith('SK ') ? label : label.toLowerCase()}`;
    });
  return names.length > 1
    ? `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`
    : (names[0] ?? 'an administrator');
}

function StepRow({ step, user }: { step: SetupStep; user: Me }) {
  const place = STEP_PLACES[step.key];
  const may = place ? roleMay(user.role, place.permission) : false;
  const body = (
    <>
      <Circle aria-hidden className="text-ink-muted size-5 shrink-0" strokeWidth={1.5} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{step.label}</span>
        {place && (
          <span className="text-ink-muted block text-xs">
            {may ? place.where : `Done by ${whoMay(place.permission)}`}
          </span>
        )}
      </span>
      <Stamp tone={step.required ? 'warn' : 'neutral'} className="shrink-0">
        {step.required ? 'Required' : 'Optional'}
      </Stamp>
      {may && <ChevronRight aria-hidden className="text-ink-muted size-4 shrink-0" />}
    </>
  );
  return (
    <li>
      {may && place ? (
        <Link
          href={place.href}
          className="text-ink hover:bg-paper flex min-h-14 items-center gap-3 px-4 py-3 no-underline transition-colors sm:px-5"
        >
          {body}
        </Link>
      ) : (
        <div className="flex min-h-14 items-center gap-3 px-4 py-3 sm:px-5">{body}</div>
      )}
    </li>
  );
}

function DoneSteps({ steps }: { steps: SetupStep[] }) {
  if (steps.length === 0) return null;
  return (
    <details className="border-rule group border-t">
      <summary className="text-ink-muted hover:text-ink flex h-11 cursor-pointer items-center gap-2 px-4 text-sm sm:px-5">
        <ChevronRight
          aria-hidden
          className="size-4 transition-transform group-open:rotate-90"
          strokeWidth={1.5}
        />
        Done <span className="tabular-nums">· {steps.length}</span>
      </summary>
      <ul className="divide-rule divide-y pb-1">
        {steps.map((step) => (
          <li key={step.key} className="flex min-h-11 items-center gap-3 px-4 py-2 sm:px-5">
            <CircleCheck aria-hidden className="text-ok size-5 shrink-0" strokeWidth={1.5} />
            <span className="text-ink-muted text-sm">{step.label}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function ActionNeeded({
  user,
  status,
  isPending,
  error,
}: {
  user: Me;
  status?: SetupStatus;
  isPending: boolean;
  error: unknown;
}) {
  const todo = status?.steps.filter((s) => !s.done) ?? [];
  const done = status?.steps.filter((s) => s.done) ?? [];
  const setupOpen = status != null && status.completedAt == null;

  return (
    <section
      aria-labelledby="action-needed"
      className="border-rule bg-surface rounded-panel border"
    >
      <div className="border-rule flex items-baseline justify-between gap-3 border-b px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h2 id="action-needed" className="text-base">
            Action needed
          </h2>
          {setupOpen && (
            <p className="text-ink-muted text-sm">
              Set up the workspace. Required items are needed before the setup can be finished.
            </p>
          )}
        </div>
        {status && todo.length > 0 && (
          <span className="text-ink-muted shrink-0 text-sm tabular-nums">{todo.length} to do</span>
        )}
      </div>

      {isPending && (
        <ul className="divide-rule divide-y" aria-busy="true" aria-label="Loading">
          {[0, 1, 2].map((i) => (
            <li key={i} className="flex min-h-14 items-center gap-3 px-4 py-3 sm:px-5">
              <span className="bg-rule/60 size-5 rounded-full" />
              <span className="bg-rule/50 rounded-control h-4 w-64 max-w-[70%]" />
            </li>
          ))}
        </ul>
      )}

      {error != null && (
        <div className="p-4 sm:p-5">
          <Notice tone="danger">{errorMessage(error)}</Notice>
        </div>
      )}

      {status && setupOpen && status.canComplete && (
        <div className="border-rule border-b px-4 py-3 sm:px-5">
          <Notice tone="ok">
            {roleMay(user.role, 'setup.complete')
              ? 'Every required item is done. Finish the setup when you are ready; you can still change all of it later.'
              : `Every required item is done. ${capitalize(whoMay('setup.complete'))} can now finish the setup.`}
          </Notice>
        </div>
      )}

      {status && todo.length > 0 && (
        <ul className="divide-rule divide-y">
          {todo.map((step) => (
            <StepRow key={step.key} step={step} user={user} />
          ))}
        </ul>
      )}

      {status && todo.length === 0 && (
        <div className="px-4 py-6 sm:px-5">
          <p className="text-sm font-medium">Nothing needs your action right now.</p>
          <p className="text-ink-muted mt-1 max-w-prose text-sm">
            Items for review, deadlines this week and returned submissions will be listed here as
            your SK starts keeping its records in e-SK Manage.
          </p>
        </div>
      )}

      {status && <DoneSteps steps={done} />}
    </section>
  );
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Console home for officials: what needs action first (DESIGN_BRIEF.md §4.1). */
function Home({ user }: { user: Me }) {
  const queryClient = useQueryClient();
  const b = user.barangay;
  const canSee = b != null && roleMay(user.role, 'workspace.read');
  const setup = useQuery({
    queryKey: workspaceKeys.setup,
    queryFn: workspace.setup,
    enabled: canSee,
  });
  const finish = useMutation({
    mutationFn: workspace.completeSetup,
    onSuccess: (status) => {
      queryClient.setQueryData(workspaceKeys.setup, status);
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.settings });
    },
  });
  const canFinish =
    roleMay(user.role, 'setup.complete') &&
    setup.data?.canComplete === true &&
    setup.data.completedAt == null;

  return (
    <>
      <PageHeader
        title={`Good day, ${user.firstName}`}
        description={formatManilaLongDate(new Date())}
        action={
          canFinish ? (
            <Button onClick={() => finish.mutate()} disabled={finish.isPending}>
              {finish.isPending ? 'Finishing…' : 'Finish setup'}
            </Button>
          ) : undefined
        }
      />
      {finish.isError && (
        <Notice tone="danger" className="mb-4">
          {errorMessage(finish.error)}
        </Notice>
      )}
      {canSee && (
        <ActionNeeded
          user={user}
          status={setup.data}
          isPending={setup.isPending}
          error={setup.error}
        />
      )}
    </>
  );
}

export default function DashboardPage() {
  return <SignedIn>{(user) => <Home user={user} />}</SignedIn>;
}
