import type {
  ComponentProps,
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { cn } from '@/lib/utils';

/**
 * Form controls (DESIGN_BRIEF.md §3–4): 6px corners, a visible border, 44px tall,
 * 16px text so phones do not zoom in. `aria-invalid` turns the border red.
 */
const control =
  'rounded-control border-rule-strong bg-surface text-ink placeholder:text-ink-muted/70 w-full border px-3 text-base transition-colors focus-visible:border-accent aria-invalid:border-danger disabled:bg-paper disabled:text-ink-muted';

export function Input({
  className,
  type = 'text',
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input type={type} className={cn(control, 'h-11', className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(control, 'min-h-24 py-2.5', className)} {...props} />;
}

/** A native select: fast on cheap phones and uses the system picker. */
export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(control, 'h-11 pr-8', className)} {...props} />;
}

/**
 * A Philippine mobile number, typed as 09XX XXX XXXX. Spaces, dashes and +63 are
 * fine: the shared schema stores every number as 09XXXXXXXXX (packages/validation).
 */
export function MobileNumberInput(props: ComponentProps<'input'>) {
  return (
    <Input
      type="tel"
      inputMode="tel"
      autoComplete="tel-national"
      placeholder="09XX XXX XXXX"
      maxLength={20}
      {...props}
    />
  );
}
