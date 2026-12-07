import type { Role } from '@esk/types';
import { PERMISSIONS, type PermissionKey } from './map.js';
import type { Actor, Condition, Grant, PermissionRule, RecordFacts } from './types.js';

function rule(key: PermissionKey): PermissionRule {
  return PERMISSIONS[key];
}

function holds(condition: Condition, actor: Actor, record: RecordFacts): boolean {
  switch (condition.type) {
    case 'ownRecord':
      return record.ownerId != null && record.ownerId === actor.id;
    case 'notOwnEntry':
      // Unknown author fails closed: separation of duties needs to know who entered it.
      return record.createdById != null && record.createdById !== actor.id;
    case 'enteredByRole':
      return record.createdByRole != null && condition.roles.includes(record.createdByRole);
    case 'inState':
      return record.state != null && condition.states.includes(record.state);
    case 'assigned':
      return record.assigneeIds?.includes(actor.id) ?? false;
  }
}

function grantApplies(grant: Grant, actor: Actor, record: RecordFacts | undefined): boolean {
  if (!grant.roles.includes(actor.role)) return false;
  if (!grant.when?.length) return true;
  if (!record) return false;
  return grant.when.every((condition) => holds(condition, actor, record));
}

/**
 * Whether a role could ever do this, ignoring record conditions. Use it for
 * route guards and for showing entry points such as a "New" button.
 */
export function roleMay(role: Role, key: PermissionKey): boolean {
  return rule(key).grants.some((grant) => grant.roles.includes(role));
}

/**
 * Whether this person may do this to this record. Grants with conditions need
 * the record; without it they fail closed. The API calls this in services
 * before acting; the web app calls it to show or hide an action.
 */
export function can(actor: Actor, key: PermissionKey, record?: RecordFacts): boolean {
  return rule(key).grants.some((grant) => grantApplies(grant, actor, record));
}

/** Roles that hold the key in at least one grant, for the "Who can do what" page. */
export function rolesFor(key: PermissionKey): Role[] {
  return [...new Set(rule(key).grants.flatMap((grant) => grant.roles))];
}
