/** The current year in Manila (the seed has no dependency on @esk/types). */
export function manilaYear(now = new Date()): number {
  return Number(
    new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', year: 'numeric' }).format(now),
  );
}
