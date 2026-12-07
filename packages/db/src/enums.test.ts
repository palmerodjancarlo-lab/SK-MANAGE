import { ROLES, SEXES, WORKSPACE_STATUSES } from '@esk/types';
import { describe, expect, it } from 'vitest';
import { Role, Sex, WorkspaceStatus } from './generated/prisma/enums.js';

// The web app uses @esk/types and never imports Prisma, so both lists must match.
describe('Prisma enums match @esk/types', () => {
  it.each([
    ['Role', Role, ROLES],
    ['Sex', Sex, SEXES],
    ['WorkspaceStatus', WorkspaceStatus, WORKSPACE_STATUSES],
  ])('%s', (_name, prismaEnum, shared) => {
    expect(Object.values(prismaEnum)).toEqual([...shared]);
  });
});
