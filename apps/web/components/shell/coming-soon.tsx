import Link from 'next/link';
import { PageHeader } from '@/components/ui/page-header';
import { Stamp } from '@/components/ui/stamp';

/**
 * A Console section that is not built yet: its title, one line on what it will do,
 * and a plain note. Keeps every menu link working until the real page lands.
 */
export function ComingSoon({
  title,
  description,
  back = { href: '/', label: 'Back to Home' },
}: {
  title: string;
  description: string;
  back?: { href: string; label: string };
}) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <section className="border-rule-strong bg-surface rounded-panel flex flex-col items-start gap-3 border border-dashed px-4 py-6 sm:px-6">
        <Stamp>Coming in a later update</Stamp>
        <p className="text-ink-muted max-w-prose text-sm">This section is not available yet.</p>
        <Link href={back.href} className="text-sm">
          {back.label}
        </Link>
      </section>
    </>
  );
}
