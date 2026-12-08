'use client';

import { cn } from '@/lib/utils';

export interface FilterOption {
  /** undefined: no filter ("All"). */
  value: string | undefined;
  label: string;
}

/**
 * A row of filters above a list (DESIGN_BRIEF.md §4: filters at the top). One is
 * chosen at a time; on phones the row scrolls sideways instead of wrapping.
 */
export function FilterTabs({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: FilterOption[];
  value: string | undefined;
  onChange: (value: string | undefined) => void;
}) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div
        role="group"
        aria-label={label}
        className="border-rule-strong bg-surface rounded-control inline-flex gap-0.5 border p-0.5"
      >
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.label}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option.value)}
              className={cn(
                'h-10 rounded-[4px] px-3 text-sm whitespace-nowrap transition-colors',
                active ? 'bg-accent/8 text-accent font-medium' : 'text-ink hover:bg-paper',
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
