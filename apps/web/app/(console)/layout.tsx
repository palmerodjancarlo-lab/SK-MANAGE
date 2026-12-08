import type { ReactNode } from 'react';
import { ConsoleShell } from '@/components/shell/console-shell';

/**
 * The Console: every signed-in page (glossary). The shell always renders the page;
 * only the menu highlight, which reads the URL, waits inside its own <Suspense>.
 */
export default function ConsoleLayout({ children }: { children: ReactNode }) {
  return <ConsoleShell>{children}</ConsoleShell>;
}
