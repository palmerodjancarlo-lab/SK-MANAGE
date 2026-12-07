import type { Role } from '@esk/types';

const SYSTEM_ROLES: readonly Role[] = ['SUPER_ADMIN', 'MUNICIPAL_ADMIN'];

interface AccountFacts {
  role: Role;
  isActive: boolean;
  archivedAt: Date | null;
  barangay: { workspaceStatus: string | null } | null;
}

/**
 * Why an account may not be used right now, or null. Shared by sign-in, token
 * refresh and every request. Workspace accounts need an ACTIVE workspace.
 */
export function accountProblem(user: AccountFacts): 'deactivated' | 'workspace' | null {
  if (!user.isActive || user.archivedAt) return 'deactivated';
  if (!SYSTEM_ROLES.includes(user.role) && user.barangay?.workspaceStatus !== 'ACTIVE') {
    return 'workspace';
  }
  return null;
}
