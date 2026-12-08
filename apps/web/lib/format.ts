import { APP_TIME_ZONE } from '@esk/types';

const pesoNumber = new Intl.NumberFormat('en-PH', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Peso amount as the brief writes it: `₱ 152,400.00`, minus sign in front
 * for negatives. Accepts numbers or the decimal strings Prisma sends.
 */
export function formatPeso(amount: number | string): string {
  const value = typeof amount === 'string' ? Number(amount) : amount;
  if (!Number.isFinite(value)) return '—';
  const text = `₱ ${pesoNumber.format(Math.abs(value))}`;
  return value < 0 ? `−${text}` : text;
}

const manilaDateTime = new Intl.DateTimeFormat('en-PH', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

/** Date and time in Manila, e.g. `Dec 7, 2026, 11:44 PM`. */
export function formatManilaDateTime(instant: Date | string): string {
  return manilaDateTime.format(typeof instant === 'string' ? new Date(instant) : instant);
}

const manilaLongDate = new Intl.DateTimeFormat('en-PH', {
  timeZone: APP_TIME_ZONE,
  weekday: 'long',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});

/** The day in Manila, e.g. `Tuesday, December 8, 2026`. */
export function formatManilaLongDate(instant: Date | string): string {
  return manilaLongDate.format(typeof instant === 'string' ? new Date(instant) : instant);
}

const manilaDate = new Intl.DateTimeFormat('en-PH', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: 'short',
  day: 'numeric',
});

/** The day in Manila, short: `Dec 8, 2026`. */
export function formatManilaDate(instant: Date | string): string {
  return manilaDate.format(typeof instant === 'string' ? new Date(instant) : instant);
}

/** "Barangay Tawiran, Santa Cruz, Marinduque" from the API's nested place. */
export function placeName(b: {
  name: string;
  municipality: { name: string; province?: { name: string } | null };
}): string {
  return [`Barangay ${b.name}`, b.municipality.name, b.municipality.province?.name]
    .filter(Boolean)
    .join(', ');
}

/** A file's size for people: `820 KB`, `2.4 MB`. */
export function formatFileSize(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.ceil(bytes / 1024))} KB`;
}

/**
 * The first number of the year a workspace number format gives, e.g.
 * `SK-RES-{YYYY}-{NNN}` → `SK-RES-2026-001`. A preview only; the API numbers records.
 */
export function sampleDocumentNumber(format: string, year: number): string {
  return format
    .replaceAll('{YYYY}', String(year))
    .replaceAll('{YY}', String(year).slice(-2))
    .replaceAll('{NNN}', '001');
}
