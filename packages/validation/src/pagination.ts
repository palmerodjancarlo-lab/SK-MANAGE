import { z } from 'zod';
import { MESSAGES } from './messages.js';

export const MAX_PAGE_LIMIT = 100;
export const DEFAULT_PAGE_LIMIT = 20;

/**
 * Query string of every list endpoint: `?page=&limit=&search=&sort=&order=`
 * (PROJECT_PLAN.md §7). Values arrive as strings, so numbers are coerced.
 * Each endpoint narrows `sort` to its own columns with `.extend()`.
 */
export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1, MESSAGES.list.pageMin).default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, MESSAGES.list.limitRange)
    .max(MAX_PAGE_LIMIT, MESSAGES.list.limitRange)
    .default(DEFAULT_PAGE_LIMIT),
  search: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((value) => (value ? value : undefined)),
  sort: z.string().trim().max(50).optional(),
  order: z.enum(['asc', 'desc'], { error: MESSAGES.list.orderValue }).default('desc'),
});

export type ListQuery = z.infer<typeof listQuerySchema>;

/** Rows to skip for a page; for Prisma's `skip`. */
export function pageOffset({ page, limit }: Pick<ListQuery, 'page' | 'limit'>): number {
  return (page - 1) * limit;
}
