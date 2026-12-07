import { describe, expect, it } from 'vitest';
import { MESSAGES } from './messages.js';
import { listQuerySchema, pageOffset } from './pagination.js';

describe('listQuerySchema', () => {
  it('applies defaults to an empty query', () => {
    expect(listQuerySchema.parse({})).toEqual({ page: 1, limit: 20, order: 'desc' });
  });

  it('coerces strings from the query string', () => {
    const query = listQuerySchema.parse({
      page: '3',
      limit: '50',
      search: ' Ibaba ',
      order: 'asc',
    });
    expect(query).toMatchObject({ page: 3, limit: 50, search: 'Ibaba', order: 'asc' });
  });

  it('drops an empty search', () => {
    expect(listQuerySchema.parse({ search: '   ' }).search).toBeUndefined();
  });

  it('refuses more than 100 rows per page with the shared message', () => {
    const result = listQuerySchema.safeParse({ limit: '500' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(MESSAGES.list.limitRange);
  });

  it('refuses page 0', () => {
    expect(listQuerySchema.safeParse({ page: '0' }).success).toBe(false);
  });
});

describe('pageOffset', () => {
  it('skips the rows of earlier pages', () => {
    expect(pageOffset({ page: 1, limit: 20 })).toBe(0);
    expect(pageOffset({ page: 4, limit: 25 })).toBe(75);
  });
});
