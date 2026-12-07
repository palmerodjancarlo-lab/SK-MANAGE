import { describe, expect, it } from 'vitest';
import { DEFAULT_LIST_ITEMS, defaultListRows } from './defaults.js';
import { ListKey } from './generated/prisma/enums.js';

describe('default lists', () => {
  it('uses only list keys the database knows', () => {
    const keys = new Set(Object.values(ListKey));
    for (const item of DEFAULT_LIST_ITEMS) expect(keys.has(item.listKey)).toBe(true);
  });

  it('has no duplicate labels within a list (the database refuses them)', () => {
    const seen = new Set(DEFAULT_LIST_ITEMS.map((i) => `${i.listKey}|${i.label.toLowerCase()}`));
    expect(seen.size).toBe(DEFAULT_LIST_ITEMS.length);
  });

  it('numbers items from zero within each list', () => {
    const rows = defaultListRows('b1');
    const events = rows.filter((r) => r.listKey === 'EVENT_TYPE').map((r) => r.sortOrder);
    expect(events).toEqual(events.map((_, i) => i));
    expect(rows.every((r) => r.barangayId === 'b1')).toBe(true);
  });
});
