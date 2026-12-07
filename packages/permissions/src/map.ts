import type { PermissionRule } from './types.js';

/**
 * The permission map (PROJECT_PLAN.md §4.1). One entry per action. The API's
 * PermissionsGuard and the web app both read it, so they cannot drift apart.
 *
 * Each phase adds the keys for the modules it builds. Barangay scoping is not
 * written here: BarangayScopeGuard applies it to every barangay-owned record.
 * WORKSPACE_ADMIN is deliberately absent from every money and approval key.
 */
export const PERMISSIONS = {
  'audit-logs.read': {
    description: 'Read the Audit Logs of the barangay.',
    grants: [{ roles: ['SUPER_ADMIN', 'WORKSPACE_ADMIN', 'SK_CHAIRPERSON'] }],
  },

  'expense.approve': {
    description:
      "Approve an expense. The SK Chairperson approves other officers' expenses; " +
      "the SK Treasurer approves the SK Chairperson's. Nobody approves their own.",
    grants: [
      {
        roles: ['SK_CHAIRPERSON'],
        when: [{ type: 'notOwnEntry' }, { type: 'inState', states: ['SUBMITTED'] }],
      },
      {
        roles: ['SK_TREASURER'],
        when: [
          { type: 'notOwnEntry' },
          { type: 'enteredByRole', roles: ['SK_CHAIRPERSON'] },
          { type: 'inState', states: ['SUBMITTED'] },
        ],
      },
    ],
  },

  'fund.confirm': {
    description:
      'Confirm that recorded funds were received. The other officer confirms: ' +
      "the SK Treasurer confirms the SK Chairperson's entries and the other way round.",
    grants: [
      {
        roles: ['SK_CHAIRPERSON'],
        when: [{ type: 'notOwnEntry' }, { type: 'inState', states: ['SUBMITTED'] }],
      },
      {
        roles: ['SK_TREASURER'],
        when: [{ type: 'notOwnEntry' }, { type: 'inState', states: ['SUBMITTED'] }],
      },
    ],
  },

  'announcement.update': {
    description:
      'Edit an announcement. The SK Chairperson and SK Secretary edit any; an SK Kagawad edits only their own.',
    grants: [
      { roles: ['SK_CHAIRPERSON', 'SK_SECRETARY'] },
      { roles: ['SK_KAGAWAD'], when: [{ type: 'ownRecord' }] },
    ],
  },

  'attendance.record': {
    description:
      'Record attendance at an event. The SK Chairperson and SK Secretary always can; ' +
      'an SK Kagawad only at events they are assigned to.',
    grants: [
      { roles: ['SK_CHAIRPERSON', 'SK_SECRETARY'] },
      { roles: ['SK_KAGAWAD'], when: [{ type: 'assigned' }] },
    ],
  },
} as const satisfies Record<string, PermissionRule>;

export type PermissionKey = keyof typeof PERMISSIONS;
