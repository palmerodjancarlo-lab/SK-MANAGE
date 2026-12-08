'use client';

import { workspaceKeys, type SealKindName, type SealView } from '@esk/api-client';
import { roleMay } from '@esk/permissions';
import type { Me } from '@esk/types';
import { SEAL_LIMIT, uploadProblem } from '@esk/validation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { FileDrop } from '@/components/ui/file-drop';
import { Notice } from '@/components/ui/notice';
import { workspace } from '@/lib/api';
import { formatManilaDate } from '@/lib/format';
import { errorMessage } from '@/lib/forms';
import { whoMay } from '@/lib/who-may';
import { SettingsSection } from './section';

const KINDS: Array<{ kind: SealKindName; title: string; use: string }> = [
  { kind: 'BARANGAY', title: 'Barangay seal', use: "The barangay's official seal." },
  { kind: 'SK', title: 'SK seal', use: 'Also shown beside the workspace name.' },
  { kind: 'MUNICIPALITY', title: 'Municipal seal', use: 'The seal of the city or municipality.' },
];

function SealCard({
  kind,
  title,
  use,
  seal,
  canEdit,
}: {
  kind: SealKindName;
  title: string;
  use: string;
  seal?: SealView;
  canEdit: boolean;
}) {
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  // A seal that is already there keeps the card small until someone wants to replace it.
  const [replacing, setReplacing] = useState(false);
  const problem = file ? uploadProblem(file, SEAL_LIMIT) : null;
  const upload = useMutation({
    mutationFn: (chosen: File) => workspace.uploadSeal(kind, chosen),
    onSuccess: async () => {
      setFile(null);
      setReplacing(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: workspaceKeys.settings }),
        queryClient.invalidateQueries({ queryKey: workspaceKeys.setup }),
      ]);
    },
  });

  return (
    <div className="border-rule rounded-panel flex flex-col gap-3 border p-4">
      <div className="flex items-center gap-3">
        {seal ? (
          // eslint-disable-next-line @next/next/no-img-element -- uploaded seal served by the API
          <img
            src={seal.url}
            alt={title}
            width={64}
            height={64}
            className="size-16 shrink-0 rounded-full object-contain"
          />
        ) : (
          <span
            aria-hidden
            className="border-rule-strong size-16 shrink-0 rounded-full border border-dashed"
          />
        )}
        <div className="min-w-0">
          <h3 className="text-sm font-semibold">{title}</h3>
          <p className="text-ink-muted text-xs">{use}</p>
          <p className="text-ink-muted text-xs tabular-nums">
            {seal ? `Uploaded ${formatManilaDate(seal.updatedAt)}` : 'Not uploaded yet'}
          </p>
        </div>
      </div>

      {canEdit && seal && !replacing && (
        <>
          {upload.isSuccess && <Notice tone="ok">Seal saved.</Notice>}
          <Button
            variant="secondary"
            className="self-start"
            onClick={() => {
              upload.reset();
              setReplacing(true);
            }}
          >
            Replace seal
          </Button>
        </>
      )}

      {canEdit && (!seal || replacing) && (
        <>
          <Field label={seal ? 'New image' : 'Image'} error={problem ?? undefined}>
            <FileDrop
              limit={SEAL_LIMIT}
              file={file}
              onChange={(chosen) => {
                setFile(chosen);
                upload.reset();
              }}
              disabled={upload.isPending}
              prompt="Tap to choose the image or drag it here"
              previewClassName="max-h-32"
            />
          </Field>
          {upload.isError && <Notice tone="danger">{errorMessage(upload.error)}</Notice>}
          <div className="flex flex-wrap gap-2">
            {file && (
              <Button disabled={!!problem || upload.isPending} onClick={() => upload.mutate(file)}>
                {upload.isPending ? 'Uploading…' : seal ? 'Save new seal' : 'Upload seal'}
              </Button>
            )}
            {seal && (
              <Button
                variant="secondary"
                disabled={upload.isPending}
                onClick={() => {
                  setFile(null);
                  upload.reset();
                  setReplacing(false);
                }}
              >
                Cancel
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/** The three seals that brand the workspace and its documents (DESIGN_BRIEF.md §3). */
export function SealsSection({ user, seals }: { user: Me; seals: SealView[] }) {
  const canEdit = roleMay(user.role, 'seal.update');
  return (
    <SettingsSection
      id="seals"
      title="Seals"
      description="They brand this workspace and its printed documents. Use a square image with a clear or white background."
      readOnly={canEdit ? undefined : `Only ${whoMay('seal.update')} can change the seals.`}
    >
      <div className="grid gap-4 md:grid-cols-3">
        {KINDS.map((k) => (
          <SealCard
            key={k.kind}
            {...k}
            seal={seals.find((s) => s.kind === k.kind)}
            canEdit={canEdit}
          />
        ))}
      </div>
    </SettingsSection>
  );
}
