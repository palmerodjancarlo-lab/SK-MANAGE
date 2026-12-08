import {
  LIST_KEYS,
  OFFICIAL_KINDS,
  OFFICIAL_POSITIONS,
  ONBOARDING_STATUSES,
  ROLES,
  WORKSPACE_ROLES,
} from '@esk/types';
import { z } from 'zod';
import { emailSchema, personNameSchema, phMobileSchema, blankAs } from './auth.js';
import { MESSAGES } from './messages.js';
import { listQuerySchema } from './pagination.js';

const id = z.string().trim().min(1).max(40);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((value) => value || null);
const optionalName = z
  .string()
  .trim()
  .max(100, MESSAGES.fields.nameTooLong)
  .optional()
  .nullable()
  .transform((value) => value || null);
const suffix = z
  .string()
  .trim()
  .max(10, MESSAGES.fields.nameTooLong)
  .optional()
  .nullable()
  .transform((value) => value || null);
/** `YYYY-MM-DD`, a calendar date (stored as a date-only value). */
export const isoDateSchema = z.iso.date({ error: 'Enter a date.' });

export const archiveReasonSchema = z.object({
  reason: z
    .string({ error: MESSAGES.archive.reason })
    .trim()
    .min(5, MESSAGES.archive.reason)
    .max(500),
});
export type ArchiveReasonInput = z.infer<typeof archiveReasonSchema>;

// ── Locations ─────────────────────────────────────────────────────────

export const locationQuerySchema = z.object({
  regionId: id.optional(),
  provinceId: id.optional(),
  municipalityId: id.optional(),
  search: z.string().trim().max(100).optional(),
});

// ── Onboarding ────────────────────────────────────────────────────────

/** Multipart form fields of a workspace request; the proof is the `proof` file. */
export const onboardingRequestSchema = z.object({
  barangayId: z
    .string({ error: MESSAGES.onboarding.chooseBarangay })
    .trim()
    .min(1, MESSAGES.onboarding.chooseBarangay)
    .max(40),
  requesterName: personNameSchema,
  requesterEmail: emailSchema,
  requesterPhone: blankAs(phMobileSchema.optional(), undefined),
  position: z.enum(OFFICIAL_POSITIONS).default('CHAIRPERSON'),
  message: optionalText(1000),
});
export type OnboardingRequestInput = z.infer<typeof onboardingRequestSchema>;

export const onboardingListQuerySchema = listQuerySchema.extend({
  status: z.enum(ONBOARDING_STATUSES).optional(),
});

export const rejectOnboardingSchema = z.object({
  reason: z.string().trim().min(5, MESSAGES.archive.reason).max(1000),
});

// ── Workspace settings ────────────────────────────────────────────────

const numberFormat = z
  .string()
  .trim()
  .max(40)
  .refine((v) => v.includes('{NNN}') && /^(?:[A-Za-z0-9\-/ .]|\{YYYY\}|\{YY\}|\{NNN\})+$/.test(v), {
    error: MESSAGES.workspace.numberFormat,
  });

export const workspaceSettingsSchema = z
  .object({
    areaLabel: z.enum(['Sitio', 'Purok']),
    resolutionNumberFormat: numberFormat,
    minutesNumberFormat: numberFormat,
    programNumberFormat: numberFormat,
    documentNumberFormat: numberFormat,
    // Blank means "none": the form sends '' for an emptied field.
    contactEmail: blankAs(emailSchema.nullable(), null),
    contactPhone: optionalText(30),
    officeAddress: optionalText(300),
    facebookUrl: blankAs(
      z
        .url({ protocol: /^https$/, error: 'Enter the full https:// link.' })
        .max(300)
        .nullable(),
      null,
    ),
  })
  .partial();
export type WorkspaceSettingsInput = z.infer<typeof workspaceSettingsSchema>;

/** Money is sent as a string or number and kept as a 2-decimal string. */
const money = z.coerce
  .number({ error: 'Enter an amount.' })
  .min(0, 'The amount cannot be negative.')
  .max(999_999_999_999.99)
  .transform((n) => n.toFixed(2));
const percent = z.coerce
  .number()
  .min(0)
  .max(100)
  .transform((n) => n.toFixed(2));

export const budgetSettingsSchema = z
  .object({
    fiscalYear: z.coerce.number().int().min(2020).max(2100),
    // Blank is "not set yet", not ₱0.00.
    skFundAmount: blankAs(money.nullable(), null),
    psLimitPercent: percent,
    trainingLimitPercent: percent,
    capitalOutlayMinimum: money,
  })
  .partial();
export type BudgetSettingsInput = z.infer<typeof budgetSettingsSchema>;

// ── Lists ─────────────────────────────────────────────────────────────

export const listKeySchema = z.enum(LIST_KEYS);
const label = z
  .string({ error: MESSAGES.fields.required })
  .trim()
  .min(1, MESSAGES.fields.required)
  .max(80);

export const createListItemSchema = z.object({ label });
export const updateListItemSchema = z
  .object({ label, isHidden: z.boolean() })
  .partial()
  .refine((v) => v.label !== undefined || v.isHidden !== undefined, {
    error: MESSAGES.fields.required,
  });
export const reorderListSchema = z.object({ ids: z.array(id).min(1).max(500) });

// ── Committees ────────────────────────────────────────────────────────

export const committeeSchema = z.object({
  name: z.string().trim().min(2, MESSAGES.fields.required).max(100),
  description: optionalText(500),
  headUserId: id.nullable().optional(),
});
export const updateCommitteeSchema = committeeSchema.partial();
export type CommitteeInput = z.infer<typeof committeeSchema>;

// ── Council ───────────────────────────────────────────────────────────

export const councilTermSchema = z.object({
  label: z.string().trim().min(2).max(60),
  startsOn: isoDateSchema,
  endsOn: isoDateSchema,
  status: z.enum(['ACTIVE', 'INCOMING']),
});
export const updateCouncilTermSchema = councilTermSchema.omit({ status: true }).partial();
export type CouncilTermInput = z.infer<typeof councilTermSchema>;

const officialBase = z.object({
  position: z.enum(OFFICIAL_POSITIONS),
  kind: z.enum(OFFICIAL_KINDS),
  firstName: personNameSchema,
  middleName: optionalName,
  lastName: personNameSchema,
  suffix,
  email: emailSchema.nullable().optional(),
  startedOn: isoDateSchema.nullable().optional(),
});
export const councilOfficialSchema = officialBase.extend({
  /** Link an existing account of the barangay (e.g. appoint a KK member). */
  userId: id.nullable().optional(),
  /** Email an invite now (active term, no linked account). */
  sendInvite: z.boolean().default(false),
});
export const updateCouncilOfficialSchema = officialBase.partial();
export type CouncilOfficialInput = z.infer<typeof councilOfficialSchema>;

export const endOfficialSchema = z.object({
  endedOn: isoDateSchema,
  reason: z.string().trim().min(5, MESSAGES.archive.reason).max(300),
  /** What happens to the linked account: deactivate it, or make it a KK member again. */
  account: z.enum(['deactivate', 'make-member']).default('deactivate'),
});

// ── Users and invites ─────────────────────────────────────────────────

export const inviteSchema = z.object({
  email: emailSchema,
  role: z.enum(WORKSPACE_ROLES),
  firstName: optionalName,
  lastName: optionalName,
});
export type InviteInput = z.infer<typeof inviteSchema>;

export const bulkInviteSchema = z.object({
  invites: z.array(inviteSchema).min(1).max(30, MESSAGES.users.bulkLimit),
});

export const systemInviteSchema = z
  .object({
    email: emailSchema,
    role: z.enum(['SUPER_ADMIN', 'MUNICIPAL_ADMIN']),
    municipalityId: id.nullable().optional(),
    firstName: optionalName,
    lastName: optionalName,
  })
  .refine((v) => v.role !== 'MUNICIPAL_ADMIN' || !!v.municipalityId, {
    error: MESSAGES.users.municipalityRequired,
    path: ['municipalityId'],
  });

export const updateUserSchema = z
  .object({
    firstName: personNameSchema,
    middleName: optionalName,
    lastName: personNameSchema,
    suffix,
    contactNumber: blankAs(phMobileSchema.nullable(), null),
    role: z.enum(WORKSPACE_ROLES),
  })
  .partial();
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

/** The signed-in person's own details (My account). */
export const updateProfileSchema = updateUserSchema.omit({ role: true });

export const userListQuerySchema = listQuerySchema.extend({
  role: z.enum(ROLES).optional(),
  status: z.enum(['active', 'inactive', 'archived']).optional(),
});

export const auditLogQuerySchema = listQuerySchema.extend({
  action: z.string().trim().max(60).optional(),
  entity: z.string().trim().max(60).optional(),
  actorId: id.optional(),
  barangayId: id.optional(),
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
});

export const workspaceListQuerySchema = listQuerySchema.extend({
  status: z.enum(['PENDING', 'ACTIVE', 'SUSPENDED']).optional(),
  municipalityId: id.optional(),
});
