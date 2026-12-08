import type { ReactNode } from 'react';

/**
 * One part of Settings: a heading people can link to (`/settings#seals`), one line
 * on what it is for, and who may change it when the reader may not.
 */
export function SettingsSection({
  id,
  title,
  description,
  readOnly,
  children,
}: {
  id: string;
  title: string;
  description: ReactNode;
  /** "Only the SK Chairperson or … can change these." Shown when the reader can't. */
  readOnly?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="border-rule bg-surface rounded-panel scroll-mt-20 border lg:scroll-mt-6"
    >
      <div className="border-rule border-b px-4 py-3 sm:px-5">
        <h2 id={`${id}-title`} className="text-base">
          {title}
        </h2>
        <p className="text-ink-muted mt-0.5 max-w-prose text-sm">{description}</p>
        {readOnly && <p className="text-ink-muted mt-1 text-sm">{readOnly}</p>}
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}
