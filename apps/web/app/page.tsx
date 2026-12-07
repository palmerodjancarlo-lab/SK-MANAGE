'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { homeFor, useSession } from '@/lib/session';

/**
 * The app opens straight to sign-in or the Console, never a marketing page
 * (DESIGN_BRIEF.md §6). The product page for other SKs comes later (§5, item 7).
 */
export default function RootPage() {
  const session = useSession();
  const router = useRouter();

  useEffect(() => {
    if (session.status === 'signed-in') router.replace(homeFor(session.user));
    if (session.status === 'signed-out') router.replace('/login');
  }, [session, router]);

  return (
    <div className="flex min-h-dvh items-center justify-center" aria-busy="true">
      <p className="text-ink-muted text-sm">Opening e-SK Manage…</p>
    </div>
  );
}
