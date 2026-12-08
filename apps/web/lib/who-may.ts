import { rolesFor, type PermissionKey } from '@esk/permissions';
import { ROLE_LABELS } from '@esk/types';

/**
 * The workspace roles that may do something, mid-sentence: "the SK Chairperson or
 * the SK Treasurer", "the workspace administrator or the SK Chairperson".
 */
export function whoMay(permission: PermissionKey): string {
  const names = rolesFor(permission)
    .filter((role) => role !== 'SUPER_ADMIN' && role !== 'MUNICIPAL_ADMIN')
    .map((role) => {
      const label = ROLE_LABELS[role];
      return `the ${label.startsWith('SK ') ? label : label.toLowerCase()}`;
    });
  return names.length > 1
    ? `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`
    : (names[0] ?? 'an administrator');
}
