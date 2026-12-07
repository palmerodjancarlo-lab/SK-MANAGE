import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

/**
 * Stamp-style status tag (DESIGN_BRIEF.md §3): uppercase, letter-spaced, thin
 * border, slight tint. The words carry the meaning; colour only supports them.
 */
export const stampVariants = cva(
  'rounded-stamp inline-flex items-center border px-1.5 py-px font-mono text-xs leading-5 font-medium tracking-[0.08em] uppercase',
  {
    variants: {
      tone: {
        neutral: 'border-ink-muted/50 bg-paper text-ink-muted',
        info: 'border-accent/50 bg-accent/5 text-accent',
        ok: 'border-ok/50 bg-ok/5 text-ok',
        warn: 'border-warn/50 bg-warn/5 text-warn',
        danger: 'border-danger/50 bg-danger/5 text-danger',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
);

export interface StampProps
  extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof stampVariants> {}

export function Stamp({ className, tone, ...props }: StampProps) {
  return <span className={cn(stampVariants({ tone }), className)} {...props} />;
}
