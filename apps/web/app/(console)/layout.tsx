import { Suspense, type ReactNode } from 'react';
import { ConsoleShell, ShellSkeleton } from '@/components/shell/console-shell';

/** The Console: every signed-in page (glossary). It needs the URL, so it streams in. */
export default function ConsoleLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <ConsoleShell>{children}</ConsoleShell>
    </Suspense>
  );
}
