'use client';

import { roleMay, type PermissionKey } from '@esk/permissions';
import type { Me } from '@esk/types';
import { MESSAGES } from '@esk/validation';
import type { ReactNode } from 'react';
import { Notice } from '@/components/ui/notice';
import { useSession } from '@/lib/session';

/**
 * A page's own skeleton while the session is restored. Pages render this instead
 * of nothing, so the Console layout always renders its page (Next.js validates
 * every segment for instant navigation) and nobody sees a blank screen.
 */
export function PageSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <div className="bg-rule/60 rounded-control h-7 w-48" />
      <div className="bg-rule/40 rounded-control h-4 w-80 max-w-full" />
      <div className="border-rule bg-surface rounded-panel h-64 border" />
    </div>
  );
}

/** Renders a page for the signed-in account; its skeleton until the session is known. */
export function SignedIn({ children }: { children: (user: Me) => ReactNode }) {
  const session = useSession();
  if (session.status !== 'signed-in') return <PageSkeleton />;
  return <>{children(session.user)}</>;
}

/**
 * Renders a page only for roles that may use it. The API refuses anyway; this
 * keeps people from landing on a page full of refusals.
 */
export function Require({
  permission,
  children,
}: {
  permission: PermissionKey;
  children: (user: Me) => ReactNode;
}) {
  return (
    <SignedIn>
      {(user) =>
        roleMay(user.role, permission) ? (
          children(user)
        ) : (
          <Notice tone="warn">{MESSAGES.common.forbidden}</Notice>
        )
      }
    </SignedIn>
  );
}
