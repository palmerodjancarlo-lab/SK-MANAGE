import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface FieldProps {
  label: ReactNode;
  /**
   * Shown under the control, so the inputs of a row line up whether or not they
   * have a hint: format, why it is asked, who sees it.
   */
  hint?: ReactNode;
  /** The refusal for this field, in plain words (packages/validation/messages.ts). */
  error?: string;
  /** Marks the label "(optional)"; fields are required unless said otherwise. */
  optional?: boolean;
  className?: string;
  /** One control. It gets the id and the aria links. */
  children: ReactElement<Record<string, unknown>>;
}

/** A labelled control with its hint and error, wired for screen readers. */
export function Field({ label, hint, error, optional, className, children }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const control = isValidElement(children)
    ? cloneElement(children, {
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': [hintId, errorId].filter(Boolean).join(' ') || undefined,
      })
    : children;

  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
        {optional && <span className="text-ink-muted font-normal"> (optional)</span>}
      </label>
      {control}
      {hint && (
        <p id={hintId} className="text-ink-muted text-sm">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-danger text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
