import {
  formatFileSize,
  formatManilaDateTime,
  formatManilaLongDate,
  formatPeso,
  sampleDocumentNumber,
} from './format';

describe('formatPeso', () => {
  it('writes pesos with a space, thousands separators and centavos', () => {
    expect(formatPeso(152400)).toBe('₱ 152,400.00');
    expect(formatPeso('47200.5')).toBe('₱ 47,200.50');
    expect(formatPeso(0)).toBe('₱ 0.00');
  });

  it('puts the minus sign in front', () => {
    expect(formatPeso(-1250)).toBe('−₱ 1,250.00');
  });

  it('shows a dash for something that is not a number', () => {
    expect(formatPeso('abc')).toBe('—');
  });
});

describe('formatManilaDateTime', () => {
  it('shows Manila time, not UTC', () => {
    // 15:44 UTC is 11:44 PM in Manila.
    expect(formatManilaDateTime('2026-12-07T15:44:00Z')).toMatch(/Dec 7, 2026.*11:44\s?PM/);
  });
});

describe('formatManilaLongDate', () => {
  it('names the day in Manila', () => {
    // 17:00 UTC on Dec 7 is already Tuesday, Dec 8 in Manila.
    expect(formatManilaLongDate('2026-12-07T17:00:00Z')).toBe('Tuesday, December 8, 2026');
  });
});

describe('formatFileSize', () => {
  it('shows KB under a megabyte and MB with one decimal above', () => {
    expect(formatFileSize(200)).toBe('1 KB');
    expect(formatFileSize(820 * 1024)).toBe('820 KB');
    expect(formatFileSize(2.4 * 1024 * 1024)).toBe('2.4 MB');
  });
});

describe('sampleDocumentNumber', () => {
  it('fills in the year and the first running number', () => {
    expect(sampleDocumentNumber('SK-RES-{YYYY}-{NNN}', 2026)).toBe('SK-RES-2026-001');
    expect(sampleDocumentNumber('{YY}/{NNN}', 2026)).toBe('26/001');
    expect(sampleDocumentNumber('No. {NNN}', 2027)).toBe('No. 001');
  });
});
