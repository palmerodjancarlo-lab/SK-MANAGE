/**
 * Lists every new workspace starts with (PROJECT_PLAN.md §5.2). Used by the seed
 * and by the API when a workspace is approved. Locked items are built in: they can
 * be renamed or hidden, never removed. Sitios/puroks start empty; the setup wizard
 * asks for them.
 */

export type DefaultListKey =
  | 'SITIO'
  | 'PROGRAM_CATEGORY'
  | 'BENEFICIARY_GROUP'
  | 'ACTIVITY_TYPE'
  | 'EVENT_TYPE'
  | 'ANNOUNCEMENT_CATEGORY'
  | 'YOUTH_CLASSIFICATION';

export interface DefaultListItem {
  listKey: DefaultListKey;
  label: string;
  isLocked: boolean;
}

const items = (
  listKey: DefaultListKey,
  locked: readonly string[],
  open: readonly string[] = [],
) => [
  ...locked.map((label) => ({ listKey, label, isLocked: true })),
  ...open.map((label) => ({ listKey, label, isLocked: false })),
];

export const DEFAULT_LIST_ITEMS: readonly DefaultListItem[] = [
  // KK profiling form classifications. To verify against the current DILG KK profiling form.
  ...items('YOUTH_CLASSIFICATION', [
    'In-school youth',
    'Out-of-school youth',
    'Working youth',
    'Youth with specific needs',
    'Person with disability',
    'Child in conflict with the law',
    'Indigenous people',
  ]),
  // Centers of participation of the Philippine Youth Development Plan. To verify against the current PYDP.
  ...items('PROGRAM_CATEGORY', [
    'Health',
    'Education',
    'Economic empowerment',
    'Social inclusion and equity',
    'Peace-building and security',
    'Governance',
    'Active citizenship',
    'Environment',
    'Global mobility',
  ]),
  ...items(
    'EVENT_TYPE',
    ['KK Assembly', 'SK session'],
    ['Meeting', 'Training or seminar', 'Sports', 'Community service'],
  ),
  ...items(
    'ACTIVITY_TYPE',
    [],
    ['Training or seminar', 'Sports', 'Clean-up drive', 'Consultation', 'Outreach'],
  ),
  ...items('ANNOUNCEMENT_CATEGORY', [], ['General', 'Event', 'Program', 'Notice']),
  ...items(
    'BENEFICIARY_GROUP',
    [],
    [
      'All KK members',
      'In-school youth',
      'Out-of-school youth',
      'Working youth',
      'Youth with specific needs',
    ],
  ),
];

/** Rows for `listItem.createMany`, numbered in order within each list. */
export function defaultListRows(barangayId: string, createdById: string | null = null) {
  const counters = new Map<string, number>();
  return DEFAULT_LIST_ITEMS.map((item) => {
    const sortOrder = counters.get(item.listKey) ?? 0;
    counters.set(item.listKey, sortOrder + 1);
    return { ...item, barangayId, sortOrder, createdById };
  });
}
