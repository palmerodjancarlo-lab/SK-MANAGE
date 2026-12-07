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

// ── Workspaces (Phase 2) ─────────────────────────────────────────────

/** Roles a workspace invites; system roles are invited by a super administrator. */
export const WORKSPACE_ROLES = [
  'WORKSPACE_ADMIN',
  'SK_CHAIRPERSON',
  'SK_SECRETARY',
  'SK_TREASURER',
  'SK_KAGAWAD',
] as const satisfies readonly Role[];
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export const ONBOARDING_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export type OnboardingStatus = (typeof ONBOARDING_STATUSES)[number];

export const SEAL_KINDS = ['BARANGAY', 'SK', 'MUNICIPALITY'] as const;
export type SealKind = (typeof SEAL_KINDS)[number];
export const SEAL_LABELS: Record<SealKind, string> = {
  BARANGAY: 'Barangay seal',
  SK: 'SK seal',
  MUNICIPALITY: 'Municipal seal',
};

export const LIST_KEYS = [
  'SITIO',
  'PROGRAM_CATEGORY',
  'BENEFICIARY_GROUP',
  'ACTIVITY_TYPE',
  'EVENT_TYPE',
  'ANNOUNCEMENT_CATEGORY',
  'YOUTH_CLASSIFICATION',
] as const;
export type ListKey = (typeof LIST_KEYS)[number];
export const LIST_LABELS: Record<ListKey, string> = {
  SITIO: 'Sitios / puroks',
  PROGRAM_CATEGORY: 'Program categories',
  BENEFICIARY_GROUP: 'Beneficiary groups',
  ACTIVITY_TYPE: 'Activity types',
  EVENT_TYPE: 'Event types',
  ANNOUNCEMENT_CATEGORY: 'Announcement categories',
  YOUTH_CLASSIFICATION: 'Youth classifications',
};
/** URL form of a list key: `SITIO` ↔ `sitio`, `PROGRAM_CATEGORY` ↔ `program-category`. */
export const listKeyToSlug = (key: ListKey) => key.toLowerCase().replace(/_/g, '-');
export const listKeyFromSlug = (slug: string): ListKey | null => {
  const key = slug.toUpperCase().replace(/-/g, '_');
  return (LIST_KEYS as readonly string[]).includes(key) ? (key as ListKey) : null;
};

export const TERM_STATUSES = ['INCOMING', 'ACTIVE', 'PAST'] as const;
export type TermStatus = (typeof TERM_STATUSES)[number];

export const OFFICIAL_POSITIONS = ['CHAIRPERSON', 'SECRETARY', 'TREASURER', 'KAGAWAD'] as const;
export type OfficialPosition = (typeof OFFICIAL_POSITIONS)[number];
export const POSITION_LABELS: Record<OfficialPosition, string> = {
  CHAIRPERSON: 'SK Chairperson',
  SECRETARY: 'SK Secretary',
  TREASURER: 'SK Treasurer',
  KAGAWAD: 'SK Kagawad',
};
/** The account role that goes with a council seat. */
export const POSITION_ROLES: Record<OfficialPosition, Role> = {
  CHAIRPERSON: 'SK_CHAIRPERSON',
  SECRETARY: 'SK_SECRETARY',
  TREASURER: 'SK_TREASURER',
  KAGAWAD: 'SK_KAGAWAD',
};
/** Seats one person holds at a time; up to 7 SK Kagawad (RA 10742). */
export const SINGLE_SEAT_POSITIONS = [
  'CHAIRPERSON',
  'SECRETARY',
  'TREASURER',
] as const satisfies readonly OfficialPosition[];
export const MAX_KAGAWAD = 7;

export const OFFICIAL_KINDS = ['ELECTED', 'APPOINTED'] as const;
export type OfficialKind = (typeof OFFICIAL_KINDS)[number];
