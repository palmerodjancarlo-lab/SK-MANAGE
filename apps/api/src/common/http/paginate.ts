import type { ApiList } from '@esk/types';
import { pageOffset } from '@esk/validation';

/** `skip`/`take` for Prisma and the `{ data, meta }` list shape (PROJECT_PLAN.md §7). */
export function pageArgs(query: { page: number; limit: number }) {
  return { skip: pageOffset(query), take: query.limit };
}

export function listResponse<T>(
  data: T[],
  total: number,
  query: { page: number; limit: number },
): ApiList<T> {
  return { data, meta: { page: query.page, limit: query.limit, total } };
}

/** Case-insensitive "contains" for Prisma string filters. */
export const contains = (search: string) => ({ contains: search, mode: 'insensitive' as const });
