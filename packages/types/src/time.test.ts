import { describe, expect, it } from 'vitest';
import { ageGroup, ageOn, manilaDate } from './time.js';

describe('manilaDate', () => {
  it('uses Manila time, not UTC', () => {
    // 2026-03-01 17:30 UTC is already 2026-03-02 01:30 in Manila.
    expect(manilaDate(new Date('2026-03-01T17:30:00Z'))).toBe('2026-03-02');
    // 2026-03-01 15:59 UTC is still 2026-03-01 23:59 in Manila.
    expect(manilaDate(new Date('2026-03-01T15:59:00Z'))).toBe('2026-03-01');
  });
});

describe('ageOn', () => {
  it('counts a birthday only once it has arrived', () => {
    expect(ageOn('2008-06-15', '2026-06-14')).toBe(17);
    expect(ageOn('2008-06-15', '2026-06-15')).toBe(18);
  });

  it('handles 29 February birthdays', () => {
    expect(ageOn('2008-02-29', '2026-02-28')).toBe(17);
    expect(ageOn('2008-02-29', '2026-03-01')).toBe(18);
  });

  it('rejects malformed dates', () => {
    expect(() => ageOn('15/06/2008', '2026-06-15')).toThrow(/YYYY-MM-DD/);
  });
});

describe('ageGroup', () => {
  it.each([
    [14, null],
    [15, '15-17'],
    [17, '15-17'],
    [18, '18-24'],
    [24, '18-24'],
    [25, '25-30'],
    [30, '25-30'],
    [31, null],
  ])('age %i → %s', (age, group) => {
    expect(ageGroup(age)).toBe(group);
  });
});
