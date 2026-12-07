import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';

/**
 * Sign-in, password reset, invites and the workspace request: the system logo, the
 * system name and a plain form (DESIGN_BRIEF.md §5). No photos, no slogans.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-rule bg-surface border-b">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-3 px-4 sm:px-6">
          <Link href="/login" className="text-ink flex items-center gap-3 no-underline">
            <Image src="/brand/sk-logo.svg" alt="" width={36} height={36} priority />
            <span className="leading-tight">
              <span className="block font-semibold">e-SK Manage</span>
              <span className="text-ink-muted block text-xs">Sangguniang Kabataan records</span>
            </span>
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12">{children}</main>
      <footer className="border-rule text-ink-muted border-t">
        <p className="mx-auto max-w-5xl px-4 py-4 text-xs sm:px-6">
          Your barangay&apos;s SK records, plans, budgets and reports.
        </p>
      </footer>
    </div>
  );
}
