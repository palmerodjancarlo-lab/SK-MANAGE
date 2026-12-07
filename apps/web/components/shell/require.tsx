'use client';

import { roleMay, type PermissionKey } from '@esk/permissions';
import type { Me } from '@esk/types';
import { MESSAGES } from '@esk/validation';
import type { ReactNode } from 'react';
import { Notice } from '@/components/ui/notice';
import { useSession } from '@/lib/session';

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
  const session = useSession();
  if (session.status !== 'signed-in') return null;
  if (!roleMay(session.user.role, permission)) {
    return <Notice tone="warn">{MESSAGES.common.forbidden}</Notice>;
  }
  return <>{children(session.user)}</>;
}

/** The signed-in account, for pages inside the Console (the shell waits for it). */
export function useMe(): Me | null {
  const session = useSession();
  return session.status === 'signed-in' ? session.user : null;
}
