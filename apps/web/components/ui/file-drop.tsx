'use client';

import type { UploadLimit } from '@esk/validation';
import { FileText, Upload, X } from 'lucide-react';
import { useEffect, useMemo, useState, type DragEvent } from 'react';
import { Button } from '@/components/ui/button';
import { formatFileSize } from '@/lib/format';
import { cn } from '@/lib/utils';

/**
 * The upload area for every file the app takes: proofs, seals, later receipts and
 * documents. Tap (or click, or press Enter) to choose, or drag a file onto it. Once
 * chosen it shows the name, size and a preview for images, with Remove.
 *
 * Checking the file is the form's job (`uploadProblem` from @esk/validation), so the
 * refusal shows in the Field like any other. Put it inside a <Field>: it takes the
 * id and aria attributes Field gives its control.
 */
export function FileDrop({
  limit,
  file,
  onChange,
  disabled = false,
  prompt = 'Tap to upload or drag a file here',
  previewClassName = 'max-h-48',
  ...aria
}: {
  limit: UploadLimit;
  file: File | null;
  onChange: (file: File | null) => void;
  disabled?: boolean;
  prompt?: string;
  previewClassName?: string;
  id?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}) {
  const [dragging, setDragging] = useState(false);
  const isImage = file?.type.startsWith('image/') ?? false;
  const preview = useMemo(
    () => (file && isImage ? URL.createObjectURL(file) : null),
    [file, isImage],
  );
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (disabled) return;
    const dropped = event.dataTransfer.files[0];
    if (dropped) onChange(dropped);
  };

  if (file) {
    return (
      <div className="border-rule-strong bg-surface rounded-control border p-3">
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element -- a local file, not a site image
          <img
            src={preview}
            alt={`Preview of ${file.name}`}
            className={cn('bg-paper rounded-control mb-3 w-full object-contain', previewClassName)}
          />
        )}
        <div className="flex items-center gap-3">
          {!preview && (
            <FileText aria-hidden className="text-ink-muted size-5 shrink-0" strokeWidth={1.5} />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{file.name}</p>
            <p className="text-ink-muted text-xs tabular-nums">{formatFileSize(file.size)}</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="h-11 sm:h-9"
            onClick={() => onChange(null)}
            disabled={disabled}
            aria-label={`Remove ${file.name}`}
          >
            <X aria-hidden />
            Remove
          </Button>
        </div>
      </div>
    );
  }

  return (
    <label
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={drop}
      className={cn(
        'rounded-control bg-surface flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 border border-dashed px-4 py-6 text-center transition-colors',
        'has-[:focus-visible]:outline-accent has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2',
        dragging ? 'border-accent bg-accent/5' : 'border-rule-strong hover:bg-paper',
        aria['aria-invalid'] && !dragging && 'border-danger',
        disabled && 'pointer-events-none opacity-50',
      )}
    >
      <Upload aria-hidden className="text-ink-muted size-6" strokeWidth={1.5} />
      <span className="text-sm font-medium">{prompt}</span>
      <span className="text-ink-muted text-xs">
        {limit.typesLabel}, up to {limit.sizeLabel}
      </span>
      <input
        type="file"
        accept={limit.types.join(',')}
        disabled={disabled}
        className="sr-only"
        onChange={(event) => {
          onChange(event.target.files?.[0] ?? null);
          // Choosing the same file again after Remove must fire onChange again.
          event.target.value = '';
        }}
        {...aria}
      />
    </label>
  );
}
