import { Prisma } from '@esk/db';

/**
 * Money leaves the API as a string with two decimals ("250000.50"), never a number.
 * Prisma's Decimal turns into "250000.5" on its own, so convert it with this.
 */
export function money(value: Prisma.Decimal | null): string | null;
export function money(value: Prisma.Decimal): string;
export function money(value: Prisma.Decimal | null): string | null {
  return value === null ? null : value.toFixed(2);
}

/** For Audit Logs and other plain copies of a row: Decimal values become money strings. */
export function plainValue(value: unknown): unknown {
  return Prisma.Decimal.isDecimal(value) ? (value as Prisma.Decimal).toFixed(2) : value;
}
