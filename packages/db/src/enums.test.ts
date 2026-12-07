import {
  LIST_KEYS,
  OFFICIAL_KINDS,
  OFFICIAL_POSITIONS,
  ONBOARDING_STATUSES,
  ROLES,
  SEAL_KINDS,
  SEXES,
  TERM_STATUSES,
  WORKSPACE_STATUSES,
} from '@esk/types';
import { describe, expect, it } from 'vitest';
import {
  ListKey,
  OfficialKind,
  OfficialPosition,
  OnboardingStatus,
  Role,
  SealKind,
  Sex,
  TermStatus,
  WorkspaceStatus,
} from './generated/prisma/enums.js';

// The web app uses @esk/types and never imports Prisma, so both lists must match.
describe('Prisma enums match @esk/types', () => {
  it.each([
    ['Role', Role, ROLES],
    ['Sex', Sex, SEXES],
    ['WorkspaceStatus', WorkspaceStatus, WORKSPACE_STATUSES],
    ['OnboardingStatus', OnboardingStatus, ONBOARDING_STATUSES],
    ['SealKind', SealKind, SEAL_KINDS],
    ['ListKey', ListKey, LIST_KEYS],
    ['TermStatus', TermStatus, TERM_STATUSES],
    ['OfficialPosition', OfficialPosition, OFFICIAL_POSITIONS],
    ['OfficialKind', OfficialKind, OFFICIAL_KINDS],
  ])('%s', (_name, prismaEnum, shared) => {
    expect(Object.values(prismaEnum)).toEqual([...shared]);
  });
});
