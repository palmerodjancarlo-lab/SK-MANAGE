import { ROLES, type Role } from '@esk/types';
import { describe, expect, it } from 'vitest';
import { can, roleMay, rolesFor } from './can.js';
import { PERMISSIONS, type PermissionKey } from './map.js';

const chair = { id: 'u-chair', role: 'SK_CHAIRPERSON' as const };
const treasurer = { id: 'u-treas', role: 'SK_TREASURER' as const };
const secretary = { id: 'u-sec', role: 'SK_SECRETARY' as const };
const kagawad = { id: 'u-kag', role: 'SK_KAGAWAD' as const };
const workspaceAdmin = { id: 'u-wsa', role: 'WORKSPACE_ADMIN' as const };

describe('separation of duties: expense.approve', () => {
  const bySecretary = {
    createdById: secretary.id,
    createdByRole: 'SK_SECRETARY',
    state: 'SUBMITTED',
  } as const;
  const byChair = {
    createdById: chair.id,
    createdByRole: 'SK_CHAIRPERSON',
    state: 'SUBMITTED',
  } as const;
  const byTreasurer = {
    createdById: treasurer.id,
    createdByRole: 'SK_TREASURER',
    state: 'SUBMITTED',
  } as const;

  it("lets the Chairperson approve other officers' expenses", () => {
    expect(can(chair, 'expense.approve', bySecretary)).toBe(true);
    expect(can(chair, 'expense.approve', byTreasurer)).toBe(true);
  });

  it('never lets the Chairperson approve their own expense', () => {
    expect(can(chair, 'expense.approve', byChair)).toBe(false);
  });

  it("lets the Treasurer approve only the Chairperson's expenses", () => {
    expect(can(treasurer, 'expense.approve', byChair)).toBe(true);
    expect(can(treasurer, 'expense.approve', bySecretary)).toBe(false);
    expect(can(treasurer, 'expense.approve', byTreasurer)).toBe(false);
  });

  it('only approves submitted expenses', () => {
    expect(can(chair, 'expense.approve', { ...bySecretary, state: 'APPROVED' })).toBe(false);
  });

  it('fails closed when the author is unknown', () => {
    expect(can(chair, 'expense.approve', { state: 'SUBMITTED' })).toBe(false);
    expect(can(chair, 'expense.approve')).toBe(false);
  });
});

describe('fund.confirm', () => {
  it('needs the other officer', () => {
    const byChair = { createdById: chair.id, state: 'SUBMITTED' };
    expect(can(treasurer, 'fund.confirm', byChair)).toBe(true);
    expect(can(chair, 'fund.confirm', byChair)).toBe(false);
  });
});

describe('ownership: announcement.update', () => {
  it('lets the Chairperson and Secretary edit any announcement', () => {
    expect(can(chair, 'announcement.update', { ownerId: kagawad.id })).toBe(true);
    expect(can(secretary, 'announcement.update', { ownerId: kagawad.id })).toBe(true);
  });

  it('lets a Kagawad edit only their own', () => {
    expect(can(kagawad, 'announcement.update', { ownerId: kagawad.id })).toBe(true);
    expect(can(kagawad, 'announcement.update', { ownerId: 'someone-else' })).toBe(false);
  });
});

describe('assignment: attendance.record', () => {
  it('lets a Kagawad record attendance only where assigned', () => {
    expect(can(kagawad, 'attendance.record', { assigneeIds: [kagawad.id] })).toBe(true);
    expect(can(kagawad, 'attendance.record', { assigneeIds: [] })).toBe(false);
  });
});

describe('roleMay and rolesFor', () => {
  it('ignores record conditions', () => {
    expect(roleMay('SK_KAGAWAD', 'announcement.update')).toBe(true);
    expect(roleMay('KK_MEMBER', 'announcement.update')).toBe(false);
  });

  it('lists each role once', () => {
    expect(rolesFor('expense.approve')).toEqual(['SK_CHAIRPERSON', 'SK_TREASURER']);
  });
});

describe('the map', () => {
  const keys = Object.keys(PERMISSIONS) as PermissionKey[];

  it('gives the workspace administrator no money or approval permissions', () => {
    const moneyKeys = keys.filter((key) => /^(expense|fund|donation|budget|approval)\./.test(key));
    expect(moneyKeys.length).toBeGreaterThan(0);
    for (const key of moneyKeys) expect(roleMay('WORKSPACE_ADMIN', key)).toBe(false);
    expect(can(workspaceAdmin, 'expense.approve', { createdById: 'x', state: 'SUBMITTED' })).toBe(
      false,
    );
  });

  it('only uses known roles and describes every key', () => {
    for (const key of keys) {
      const rule = PERMISSIONS[key];
      expect(rule.description.length).toBeGreaterThan(10);
      for (const grant of rule.grants) {
        for (const role of grant.roles) expect(ROLES).toContain(role satisfies Role);
      }
    }
  });
});
