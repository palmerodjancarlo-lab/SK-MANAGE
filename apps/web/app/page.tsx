import Image from 'next/image';
import Link from 'next/link';
import { ApiStatus } from '@/components/system/api-status';

const API_DOCS_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1').replace(
  /\/api\/v1\/?$/,
  '/api/docs',
);

/**
 * Phase 1 placeholder. Sign-in replaces this page in Phase 2; the installed app
 * always opens to sign-in or the dashboard, never a marketing page.
 */
export default function HomePage() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-4 py-6 sm:px-6 sm:py-10">
      <header className="flex items-center gap-3">
        <Image src="/brand/sk-logo.svg" alt="" width={40} height={40} priority />
        <div>
          <p className="text-lg leading-tight font-semibold">e-SK Manage</p>
          <p className="text-ink-muted text-sm">Sangguniang Kabataan records and reports</p>
        </div>
      </header>

      <main className="mt-10 flex-1 space-y-6">
        <div className="space-y-2">
          <h1 className="text-xl">Foundation build</h1>
          <p className="text-ink-muted max-w-prose">
            The monorepo, API, database and design tokens are in place. Sign-in, workspaces and user
            accounts come next, in Phase 2.
          </p>
        </div>

        <ApiStatus />

        <nav aria-label="Developer links" className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <a href={API_DOCS_URL}>API documentation</a>
          <Link href="/tokens">Design tokens</Link>
        </nav>
      </main>

      <footer className="border-rule text-ink-muted mt-10 border-t pt-4 text-xs">
        Phase 1 of 11 · PROJECT_PLAN.md
      </footer>
    </div>
  );
}
