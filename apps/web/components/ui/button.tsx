import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

/**
 * Buttons restyled to the brief: 6px corners, borders instead of shadows,
 * 44px tall by default (touch target). One primary action per screen, placed
 * top right of the page header.
 */
export const buttonVariants = cva(
  'rounded-control inline-flex items-center justify-center gap-2 border text-sm font-medium whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        /** The screen's main action. */
        primary: 'border-ink bg-ink text-paper hover:border-ink-muted hover:bg-ink-muted',
        /** Key civic actions: Approve, Confirm, Submit for review. */
        accent:
          'border-accent bg-accent text-surface hover:border-accent-strong hover:bg-accent-strong',
        secondary: 'border-rule-strong bg-surface text-ink hover:bg-paper',
        ghost: 'text-ink hover:bg-rule/60 border-transparent bg-transparent',
        /** Return, Reject, Void, Archive. Always asks for a reason first. */
        danger: 'border-danger bg-surface text-danger hover:bg-danger hover:text-surface',
      },
      size: {
        md: 'h-11 px-4',
        /** Dense desktop tables only; keep `md` on touch screens. */
        sm: 'h-9 px-3',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  return (
    <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  );
}
