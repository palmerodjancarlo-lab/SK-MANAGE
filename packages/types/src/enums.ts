/**
 * Shared enums. The string values match the Prisma enums in `packages/db`
 * (a test there keeps them in step), so the web app never imports Prisma.
 */

export const ROLES = [
  'SUPER_ADMIN',
  'MUNICIPAL_ADMIN',
  'WORKSPACE_ADMIN',
  'SK_CHAIRPERSON',
  'SK_SECRETARY',
  'SK_TREASURER',
  'SK_KAGAWAD',
  'KK_MEMBER',
] as const;
export type Role = (typeof ROLES)[number];

/** Officials of one barangay's SK council. */
export const SK_OFFICIAL_ROLES = [
  'SK_CHAIRPERSON',
  'SK_SECRETARY',
  'SK_TREASURER',
  'SK_KAGAWAD',
] as const satisfies readonly Role[];

/** Roles that are not tied to one barangay. */
export const CROSS_BARANGAY_ROLES = [
  'SUPER_ADMIN',
  'MUNICIPAL_ADMIN',
] as const satisfies readonly Role[];

/** UI labels, from the glossary (PROJECT_PLAN.md §13). */
export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: 'Super administrator',
  MUNICIPAL_ADMIN: 'Municipal administrator',
  WORKSPACE_ADMIN: 'Workspace administrator',
  SK_CHAIRPERSON: 'SK Chairperson',
  SK_SECRETARY: 'SK Secretary',
  SK_TREASURER: 'SK Treasurer',
  SK_KAGAWAD: 'SK Kagawad',
  KK_MEMBER: 'KK member',
};

export const SEXES = ['MALE', 'FEMALE'] as const;
export type Sex = (typeof SEXES)[number];

export const WORKSPACE_STATUSES = ['PENDING', 'ACTIVE', 'SUSPENDED'] as const;
export type WorkspaceStatus = (typeof WORKSPACE_STATUSES)[number];

export const APPROVAL_STATUSES = ['DRAFT', 'SUBMITTED', 'APPROVED', 'RETURNED'] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

/** Program stages (PROJECT_PLAN.md §5.6). */
export const PROGRAM_STAGES = [
  'PROPOSED',
  'APPROVED',
  'ONGOING',
  'COMPLETED',
  'LIQUIDATED',
  'CANCELLED',
] as const;
export type ProgramStage = (typeof PROGRAM_STAGES)[number];

/** Project and activity status (PROJECT_PLAN.md §5.6). */
export const PROJECT_STATUSES = ['PLANNED', 'ONGOING', 'COMPLETED', 'CANCELLED'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

/** Budget classes: Personal Services, MOOE, Capital Outlay. */
export const BUDGET_CLASSES = ['PS', 'MOOE', 'CO'] as const;
export type BudgetClass = (typeof BUDGET_CLASSES)[number];
