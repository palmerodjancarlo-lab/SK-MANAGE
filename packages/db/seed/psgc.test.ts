import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ExcelJS from 'exceljs';
import { afterAll, describe, expect, it } from 'vitest';
import { marinduqueSample } from './marinduque-sample.js';
import { classifyRows, normalizeCode, readPsgcWorkbook, type PsgcRow } from './psgc.js';

// Shaped like the PSA file; codes follow the 10-digit structure but are made up for the test.
const ROWS: PsgcRow[] = [
  { code: '0100000000', name: 'Region One', level: 'Reg' },
  { code: '0102800000', name: 'Province A', level: 'Prov' },
  { code: '0102801000', name: 'Town A', level: 'Mun' },
  { code: '0102801001', name: 'Barangay A1', level: 'Bgy' },
  { code: '0102802000', name: 'City B', level: 'City' },
  { code: '0102802001', name: 'Barangay B1', level: 'Bgy' },
  // An independent city with no province row.
  { code: '0103100000', name: 'City C', level: 'City' },
  { code: '0103100001', name: 'Barangay C1', level: 'Bgy' },
  { code: '1300000000', name: 'NCR', level: 'Reg' },
  { code: '1380100000', name: 'District One', level: 'Dist' },
  { code: '1380601000', name: 'Sub One', level: 'SubMun' },
  { code: '1380601001', name: 'Barangay S1', level: 'Bgy' },
  // An orphan, to be reported.
  { code: '9900000001', name: 'Nowhere', level: 'Bgy' },
];

describe('normalizeCode', () => {
  it('restores the leading zero lost when codes are stored as numbers', () => {
    expect(normalizeCode(102801001)).toBe('0102801001');
    expect(normalizeCode('1704005000')).toBe('1704005000');
    expect(normalizeCode(' 17 04 005 000 ')).toBe('1704005000');
  });
  it('rejects blanks and over-long values', () => {
    expect(normalizeCode(null)).toBeNull();
    expect(normalizeCode('')).toBeNull();
    expect(normalizeCode('12345678901')).toBeNull();
  });
});

describe('classifyRows', () => {
  const data = classifyRows(ROWS);

  it('sorts rows into the four levels', () => {
    expect(data.regions.map((r) => r.code)).toEqual(['0100000000', '1300000000']);
    expect(data.provinces).toEqual([
      { code: '0102800000', name: 'Province A', kind: 'PROVINCE', regionCode: '0100000000' },
      { code: '1380100000', name: 'District One', kind: 'DISTRICT', regionCode: '1300000000' },
    ]);
    expect(data.municipalities.map((m) => [m.name, m.kind])).toEqual([
      ['Town A', 'MUNICIPALITY'],
      ['City B', 'CITY'],
      ['City C', 'CITY'],
      ['Sub One', 'SUB_MUNICIPALITY'],
    ]);
  });

  it('links cities without a province row to the region only', () => {
    const cityC = data.municipalities.find((m) => m.name === 'City C');
    expect(cityC).toMatchObject({ regionCode: '0100000000', provinceCode: null });
    const townA = data.municipalities.find((m) => m.name === 'Town A');
    expect(townA?.provinceCode).toBe('0102800000');
  });

  it('links barangays to their city or municipality', () => {
    expect(data.barangays.map((b) => [b.name, b.municipalityCode])).toEqual([
      ['Barangay A1', '0102801000'],
      ['Barangay B1', '0102802000'],
      ['Barangay C1', '0103100000'],
      ['Barangay S1', '1380601000'],
    ]);
  });

  it('reports rows it cannot place', () => {
    expect(data.skipped).toEqual([
      { code: '9900000001', name: 'Nowhere', reason: 'no city or municipality' },
    ]);
  });
});

describe('readPsgcWorkbook', () => {
  let dir: string | undefined;
  afterAll(async () => {
    if (dir) await rm(dir, { recursive: true, force: true });
  });

  it('finds the header row below a title and reads numeric codes', async () => {
    dir = await mkdtemp(join(tmpdir(), 'psgc-'));
    const path = join(dir, 'psgc.xlsx');
    const workbook = new ExcelJS.Workbook();
    workbook.addWorksheet('Notes').addRow(['Read me first']);
    const sheet = workbook.addWorksheet('PSGC');
    sheet.addRow(['Philippine Standard Geographic Code']);
    sheet.addRow([]);
    sheet.addRow(['10-digit PSGC', 'Name', 'Correspondence Code', 'Geographic Level']);
    for (const row of ROWS.slice(0, 6)) sheet.addRow([Number(row.code), row.name, null, row.level]);
    await workbook.xlsx.writeFile(path);

    const data = await readPsgcWorkbook(path);
    expect(data.regions).toEqual([{ code: '0100000000', name: 'Region One' }]);
    expect(data.barangays).toHaveLength(2);
  });
});

describe('marinduqueSample', () => {
  const s = marinduqueSample;

  it('has unique 10-digit codes whose parents follow the code structure', () => {
    const codes = [...s.regions, ...s.provinces, ...s.municipalities, ...s.barangays].map(
      (r) => r.code,
    );
    expect(codes.every((c) => /^\d{10}$/.test(c))).toBe(true);
    expect(new Set(codes).size).toBe(codes.length);
    const rows = [
      ...s.regions.map((r) => ({ ...r, level: 'Reg' })),
      ...s.provinces.map((r) => ({ ...r, level: 'Prov' })),
      ...s.municipalities.map((r) => ({ ...r, level: 'Mun' })),
      ...s.barangays.map((r) => ({ ...r, level: 'Bgy' })),
    ];
    expect(classifyRows(rows)).toEqual(s);
  });

  it('includes Tawiran under Santa Cruz', () => {
    expect(s.barangays).toContainEqual({
      code: '1704005055',
      name: 'Tawiran',
      municipalityCode: '1704005000',
    });
  });
});
