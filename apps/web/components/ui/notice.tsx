import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

const tones = {
  info: { icon: Info, className: 'border-accent/40 bg-accent/5', iconClass: 'text-accent' },
  ok: { icon: CircleCheck, className: 'border-ok/40 bg-ok/5', iconClass: 'text-ok' },
  warn: { icon: TriangleAlert, className: 'border-warn/40 bg-warn/5', iconClass: 'text-warn' },
  danger: {
    icon: CircleAlert,
    className: 'border-danger/40 bg-danger/5',
    iconClass: 'text-danger',
  },
} as const;

/**
 * A short message in a bordered box: a refusal from the API, a confirmation, a
 * warning. Colour always comes with an icon and words (DESIGN_BRIEF.md §3).
 */
export function Notice({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: keyof typeof tones;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const { icon: Icon, className: toneClass, iconClass } = tones[tone];
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn('rounded-control flex gap-3 border px-3 py-2.5 text-sm', toneClass, className)}
    >
      <Icon aria-hidden className={cn('mt-0.5 size-4 shrink-0', iconClass)} strokeWidth={1.75} />
      <div className="space-y-1">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className="text-ink">{children}</div>}
      </div>
    </div>
  );
}
