import type { ReactNode } from 'react';

/**
 * Title, one line on what the page is for, and the page's one primary action,
 * always top right (DESIGN_BRIEF.md §4).
 */
export function PageHeader({
  title,
  description,
  action,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-1">
        <h1 className="text-xl">{title}</h1>
        {description && <p className="text-ink-muted max-w-prose text-sm">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
