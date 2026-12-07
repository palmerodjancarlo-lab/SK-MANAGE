/**
 * Dates are stored in UTC; "today" and date-only rules are checked in Manila time
 * (PROJECT_PLAN.md §6). Use these helpers instead of `toISOString().slice(0, 10)`,
 * which gives the wrong day before 8 AM in the Philippines.
 */

export const APP_TIME_ZONE = 'Asia/Manila';

/** KK membership ages (RA 10742). */
export const KK_MIN_AGE = 15;
export const KK_MAX_AGE = 30;

export type AgeGroup = '15-17' | '18-24' | '25-30';

const dateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The calendar date in Manila for an instant, as `YYYY-MM-DD`. */
export function manilaDate(instant: Date = new Date()): string {
  return dateFormatter.format(instant);
}

/** Splits a `YYYY-MM-DD` string into numbers. */
function parts(isoDate: string): [number, number, number] {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) throw new Error(`Expected a YYYY-MM-DD date, got "${isoDate}".`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/**
 * Age in whole years on a given Manila date. Birthdates are date-only values,
 * so both sides are compared as calendar dates. Never store the result.
 */
export function ageOn(birthdate: string, onDate: string = manilaDate()): number {
  const [by, bm, bd] = parts(birthdate);
  const [y, m, d] = parts(onDate);
  let age = y - by;
  if (m < bm || (m === bm && d < bd)) age -= 1;
  return age;
}

/** The KK age group for an age, or `null` outside 15–30. */
export function ageGroup(age: number): AgeGroup | null {
  if (age < KK_MIN_AGE || age > KK_MAX_AGE) return null;
  if (age <= 17) return '15-17';
  if (age <= 24) return '18-24';
  return '25-30';
}
