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
  // ── Workspaces and onboarding (Phase 2) ───────────────────────────
  'onboarding.review': {
    description:
      'Review requests to open a workspace: approve or reject. A municipal admin reviews only barangays in their municipality.',
    grants: [{ roles: ['SUPER_ADMIN', 'MUNICIPAL_ADMIN'] }],
  },
  'workspaces.read': {
    description: 'See the list of workspaces. A municipal admin sees only their municipality.',
    grants: [{ roles: ['SUPER_ADMIN', 'MUNICIPAL_ADMIN'] }],
  },
  'workspaces.status': {
    description: 'Suspend a workspace or make it active again.',
    grants: [{ roles: ['SUPER_ADMIN'] }],
  },
  'system-users.invite': {
    description: 'Invite super administrators and municipal admins.',
    grants: [{ roles: ['SUPER_ADMIN'] }],
  },
  'system-users.read': {
    description: 'See the super administrators and municipal admins who have accounts.',
    grants: [{ roles: ['SUPER_ADMIN'] }],
  },
  'workspace.read': {
    description: 'See the workspace: settings, seals, lists, committees and the council.',
    grants: [
      {
        roles: ['WORKSPACE_ADMIN', 'SK_CHAIRPERSON', 'SK_SECRETARY', 'SK_TREASURER', 'SK_KAGAWAD'],
      },
    ],
  },
  'workspace.settings.update': {
    description:
      'Change workspace settings: the word for parts of the barangay, number formats and public contact details.',
    grants: [{ roles: ['WORKSPACE_ADMIN', 'SK_CHAIRPERSON'] }],
  },
  'budget.settings.read': {
    description:
      'See the SK fund amount and the budget limits. Money settings: not for the workspace administrator.',
    grants: [{ roles: ['SK_CHAIRPERSON', 'SK_SECRETARY', 'SK_TREASURER', 'SK_KAGAWAD'] }],
  },
  'budget.settings.update': {
    description:
      'Change the fiscal year, the SK fund amount and the budget limits. Money settings: not for the workspace administrator.',
    grants: [{ roles: ['SK_CHAIRPERSON', 'SK_TREASURER'] }],
  },
  'seal.update': {
    description: 'Upload or replace the barangay, SK and municipal seals.',
    grants: [{ roles: ['WORKSPACE_ADMIN', 'SK_CHAIRPERSON'] }],
  },
  'list.manage': {
    description: 'Add, rename, hide, reorder and remove items of the workspace lists.',
    grants: [{ roles: ['WORKSPACE_ADMIN', 'SK_CHAIRPERSON'] }],
  },
  'committee.manage': {
    description: 'Add, edit, archive and restore committees and choose their heads.',
    grants: [{ roles: ['WORKSPACE_ADMIN', 'SK_CHAIRPERSON'] }],
  },
  'council.manage': {
    description:
      'Manage council terms and officials: incoming terms, appointments, ending an appointment, and the term handover.',
    grants: [{ roles: ['WORKSPACE_ADMIN', 'SK_CHAIRPERSON'] }],
  },
  'setup.complete': {
    description: 'Finish the workspace setup wizard.',
    grants: [{ roles: ['WORKSPACE_ADMIN', 'SK_CHAIRPERSON'] }],
  },

  // ── Accounts (Phase 2) ────────────────────────────────────────────
  'users.read': {
    description: 'See the accounts and open invites of the workspace.',
    grants: [{ roles: ['WORKSPACE_ADMIN', 'SK_CHAIRPERSON'] }],
  },
  'users.invite': {
    description: 'Invite officials and workspace administrators, one by one or in bulk.',
    grants: [{ roles: ['WORKSPACE_ADMIN', 'SK_CHAIRPERSON'] }],
  },
  'users.manage': {
    description:
      "Correct an account's name, contact or position, activate or deactivate it, send a password reset, archive and restore it. Nobody does this to their own account.",
    grants: [{ roles: ['WORKSPACE_ADMIN', 'SK_CHAIRPERSON'] }],
  },
  'system-audit-logs.read': {
    description: 'Read the Audit Logs of every workspace and of system actions.',
    grants: [{ roles: ['SUPER_ADMIN'] }],
  },
  'archive.read': {
    description: 'See archived accounts and committees of the workspace.',
    grants: [{ roles: ['WORKSPACE_ADMIN', 'SK_CHAIRPERSON'] }],
  },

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
