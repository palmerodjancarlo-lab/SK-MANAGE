import type { Role } from '@esk/types';

/** The signed-in person a check is about. */
export interface Actor {
  id: string;
  role: Role;
}

/**
 * The parts of a record that conditions look at. Services map their own rows
 * to this shape; fields a condition needs but the record lacks make it fail.
 */
export interface RecordFacts {
  /** Whose record it is (e.g. the author of an announcement, the member who asked). */
  ownerId?: string | null;
  /** Who entered it; used for separation of duties. */
  createdById?: string | null;
  /** Role of the person who entered it, at the time they entered it. */
  createdByRole?: Role | null;
  /** Workflow state, e.g. `SUBMITTED`. */
  state?: string | null;
  /** People assigned to it, e.g. attendance takers of an event. */
  assigneeIds?: readonly string[] | null;
}

/** A condition on the record. All conditions of a grant must hold. */
export type Condition =
  /** The actor owns the record. */
  | { type: 'ownRecord' }
  /** Separation of duties: the actor did not enter the record. */
  | { type: 'notOwnEntry' }
  /** The record was entered by someone holding one of these roles. */
  | { type: 'enteredByRole'; roles: readonly Role[] }
  /** The record is in one of these states. */
  | { type: 'inState'; states: readonly string[] }
  /** The actor is assigned to the record. */
  | { type: 'assigned' };

/** Roles that get a permission, optionally only when conditions hold. */
export interface Grant {
  roles: readonly Role[];
  when?: readonly Condition[];
}

export interface PermissionRule {
  /** Plain-language sentence for the "Who can do what" page. */
  description: string;
  grants: readonly Grant[];
}
