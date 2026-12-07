'use client';

import { Dialog as Primitive } from 'radix-ui';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Modal dialog (Radix, restyled to the brief): a bordered panel with the one
 * allowed shadow, no blur, 160ms fade. On phones `side="bottom"` makes it a sheet.
 */
export const Dialog = Primitive.Root;
export const DialogTrigger = Primitive.Trigger;
export const DialogClose = Primitive.Close;

export function DialogContent({
  title,
  description,
  children,
  side = 'center',
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  side?: 'center' | 'bottom';
  className?: string;
}) {
  return (
    <Primitive.Portal>
      <Primitive.Overlay className="bg-ink/40 fixed inset-0 z-40" />
      <Primitive.Content
        className={cn(
          'border-rule bg-surface shadow-popover fixed z-50 flex max-h-[90dvh] flex-col border focus-visible:outline-none',
          side === 'center'
            ? 'rounded-panel top-1/2 left-1/2 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2'
            : 'rounded-t-panel inset-x-0 bottom-0 pb-[env(safe-area-inset-bottom)]',
          className,
        )}
      >
        <div className="border-rule flex items-start justify-between gap-4 border-b px-4 py-3">
          <div className="space-y-0.5">
            <Primitive.Title className="text-base font-semibold">{title}</Primitive.Title>
            {description ? (
              <Primitive.Description className="text-ink-muted text-sm">
                {description}
              </Primitive.Description>
            ) : (
              <Primitive.Description className="sr-only">{title}</Primitive.Description>
            )}
          </div>
          <Primitive.Close
            className="rounded-control text-ink-muted hover:bg-paper hover:text-ink -mr-2 inline-flex size-11 items-center justify-center"
            aria-label="Close"
          >
            <X className="size-5" strokeWidth={1.5} />
          </Primitive.Close>
        </div>
        <div className="overflow-y-auto px-4 py-4">{children}</div>
      </Primitive.Content>
    </Primitive.Portal>
  );
}
