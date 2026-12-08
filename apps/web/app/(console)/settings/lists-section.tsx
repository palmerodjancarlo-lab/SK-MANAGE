'use client';

import { workspaceKeys, type ListItemView } from '@esk/api-client';
import { roleMay } from '@esk/permissions';
import { LIST_KEYS, LIST_LABELS, type ListKey, type Me } from '@esk/types';
import { createListItemSchema } from '@esk/validation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { PageSkeleton } from '@/components/shell/require';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { Stamp } from '@/components/ui/stamp';
import { workspace } from '@/lib/api';
import { applyApiErrors, errorMessage, useZodForm } from '@/lib/forms';
import { cn } from '@/lib/utils';
import { whoMay } from '@/lib/who-may';
import { SettingsSection } from './section';

const iconButton = 'w-11 px-0 sm:size-9';

function useRefresh() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: workspaceKeys.lists }),
      // The setup checklist counts the sitios.
      queryClient.invalidateQueries({ queryKey: workspaceKeys.setup }),
    ]);
}

function AddItem({ listKey }: { listKey: ListKey }) {
  const refresh = useRefresh();
  const [problem, setProblem] = useState<string | null>(null);
  const form = useZodForm(createListItemSchema, { defaultValues: { label: '' } });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async ({ label }) => {
    setProblem(null);
    try {
      await workspace.addListItem(listKey, label);
      form.reset({ label: '' });
      await refresh();
    } catch (error) {
      setProblem(applyApiErrors(form, error));
    }
  });

  return (
    <form method="post" onSubmit={submit} noValidate className="border-rule border-t pt-4">
      {problem && !errors.label && (
        <Notice tone="danger" className="mb-3">
          {problem}
        </Notice>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <Field label="Add an item" className="flex-1" error={errors.label?.message}>
          <Input autoComplete="off" {...form.register('label')} />
        </Field>
        <Button type="submit" variant="secondary" className="sm:mt-7" disabled={isSubmitting}>
          {isSubmitting ? 'Adding…' : 'Add'}
        </Button>
      </div>
    </form>
  );
}

function RenameItem({ item, onDone }: { item: ListItemView; onDone: () => void }) {
  const refresh = useRefresh();
  const [problem, setProblem] = useState<string | null>(null);
  const form = useZodForm(createListItemSchema, { defaultValues: { label: item.label } });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async ({ label }) => {
    setProblem(null);
    try {
      if (label !== item.label) {
        await workspace.updateListItem(item.id, { label });
        await refresh();
      }
      onDone();
    } catch (error) {
      setProblem(applyApiErrors(form, error));
    }
  });

  return (
    <form method="post" onSubmit={submit} noValidate className="flex-1 space-y-2">
      <Field
        label={`New name for ${item.label}`}
        hint="Records that use it show the new name."
        error={errors.label?.message ?? (problem || undefined)}
      >
        <Input autoComplete="off" autoFocus {...form.register('label')} />
      </Field>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : 'Save name'}
        </Button>
        <Button size="sm" variant="secondary" onClick={onDone} disabled={isSubmitting}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function ItemRow({
  item,
  index,
  count,
  canManage,
  busy,
  onMove,
  onToggle,
  onRemove,
}: {
  item: ListItemView;
  index: number;
  count: number;
  canManage: boolean;
  busy: boolean;
  onMove: (from: number, to: number) => void;
  onToggle: (item: ListItemView) => void;
  onRemove: (item: ListItemView) => void;
}) {
  const [renaming, setRenaming] = useState(false);

  return (
    <li className="border-rule flex flex-col gap-2 border-b py-2.5 last:border-0 sm:flex-row sm:items-center">
      {renaming ? (
        <RenameItem item={item} onDone={() => setRenaming(false)} />
      ) : (
        <>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <span className={cn('text-sm wrap-break-word', item.isHidden && 'text-ink-muted')}>
              {item.label}
            </span>
            {item.isHidden && <Stamp>Hidden</Stamp>}
            {item.isLocked && <Stamp tone="info">Built in</Stamp>}
          </div>
          {canManage && (
            <div className="flex flex-wrap gap-1">
              <Button
                variant="ghost"
                className={iconButton}
                aria-label={`Move ${item.label} up`}
                disabled={busy || index === 0}
                onClick={() => onMove(index, index - 1)}
              >
                <ArrowUp aria-hidden />
              </Button>
              <Button
                variant="ghost"
                className={iconButton}
                aria-label={`Move ${item.label} down`}
                disabled={busy || index === count - 1}
                onClick={() => onMove(index, index + 1)}
              >
                <ArrowDown aria-hidden />
              </Button>
              <Button
                variant="ghost"
                className={iconButton}
                aria-label={`Rename ${item.label}`}
                disabled={busy}
                onClick={() => setRenaming(true)}
              >
                <Pencil aria-hidden />
              </Button>
              <Button
                variant="ghost"
                className={iconButton}
                aria-label={item.isHidden ? `Show ${item.label} again` : `Hide ${item.label}`}
                title={item.isHidden ? 'Show again' : 'Hide from new records'}
                disabled={busy}
                onClick={() => onToggle(item)}
              >
                {item.isHidden ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
              </Button>
              {!item.isLocked && (
                <Button
                  variant="ghost"
                  className={cn(iconButton, 'text-danger')}
                  aria-label={`Remove ${item.label}`}
                  disabled={busy}
                  onClick={() => onRemove(item)}
                >
                  <Trash2 aria-hidden />
                </Button>
              )}
            </div>
          )}
        </>
      )}
    </li>
  );
}

function ListItems({
  listKey,
  items,
  canManage,
}: {
  listKey: ListKey;
  items: ListItemView[];
  canManage: boolean;
}) {
  const refresh = useRefresh();
  const [removing, setRemoving] = useState<ListItemView | null>(null);
  const change = useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onSettled: refresh,
  });

  const move = (from: number, to: number) => {
    const ids = items.map((i) => i.id);
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved!);
    change.mutate(() => workspace.reorderList(listKey, ids));
  };
  const toggle = (item: ListItemView) =>
    change.mutate(() => workspace.updateListItem(item.id, { isHidden: !item.isHidden }));

  return (
    <div className="min-w-0 flex-1 space-y-3">
      {change.isError && <Notice tone="danger">{errorMessage(change.error)}</Notice>}
      {items.length === 0 ? (
        <p className="text-ink-muted py-2 text-sm">Nothing in this list yet.</p>
      ) : (
        <ol aria-label={LIST_LABELS[listKey]}>
          {items.map((item, index) => (
            <ItemRow
              key={item.id}
              item={item}
              index={index}
              count={items.length}
              canManage={canManage}
              busy={change.isPending}
              onMove={move}
              onToggle={toggle}
              onRemove={setRemoving}
            />
          ))}
        </ol>
      )}
      {canManage && <AddItem listKey={listKey} />}
      <ConfirmDialog
        open={removing != null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Remove ${removing?.label ?? 'this item'}?`}
        confirmLabel="Remove"
        busyLabel="Removing…"
        onConfirm={async () => {
          if (!removing) return;
          await workspace.removeListItem(removing.id);
          await refresh();
        }}
      >
        <p>
          It leaves {LIST_LABELS[listKey].toLowerCase()} for good. An item that records already use
          can&apos;t be removed; hide it instead, and old records keep it.
        </p>
      </ConfirmDialog>
    </div>
  );
}

/** The workspace's own lists (PROJECT_PLAN.md §5.2): add, rename, hide, reorder, remove. */
export function ListsSection({ user }: { user: Me }) {
  const canManage = roleMay(user.role, 'list.manage');
  const [current, setCurrent] = useState<ListKey>('SITIO');
  const lists = useQuery({ queryKey: workspaceKeys.lists, queryFn: workspace.lists });
  const byKey = (key: ListKey) => lists.data?.filter((i) => i.listKey === key) ?? [];

  return (
    <SettingsSection
      id="lists"
      title="Lists"
      description="The choices offered on forms across the workspace. Hidden items aren't offered for new records but stay on old ones. Built-in items can be renamed or hidden, not removed."
      readOnly={canManage ? undefined : `Only ${whoMay('list.manage')} can change the lists.`}
    >
      {lists.isPending && <PageSkeleton />}
      {lists.isError && <Notice tone="danger">{errorMessage(lists.error)}</Notice>}
      {lists.data && (
        <div className="flex flex-col gap-4 md:flex-row md:gap-6">
          <div className="md:hidden">
            <Field label="List">
              <Select value={current} onChange={(e) => setCurrent(e.target.value as ListKey)}>
                {LIST_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {LIST_LABELS[key]} ({byKey(key).length})
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <nav aria-label="Lists" className="hidden w-60 shrink-0 md:block">
            <ul className="space-y-0.5">
              {LIST_KEYS.map((key) => (
                <li key={key}>
                  <button
                    type="button"
                    aria-current={key === current ? 'true' : undefined}
                    onClick={() => setCurrent(key)}
                    className={cn(
                      'rounded-control flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm',
                      key === current
                        ? 'bg-accent/8 text-accent font-medium'
                        : 'text-ink hover:bg-rule/60',
                    )}
                  >
                    {LIST_LABELS[key]}
                    <span className="text-ink-muted text-xs tabular-nums">{byKey(key).length}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <ListItems key={current} listKey={current} items={byKey(current)} canManage={canManage} />
        </div>
      )}
    </SettingsSection>
  );
}
