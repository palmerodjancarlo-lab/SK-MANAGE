import ExcelJS from 'exceljs';

/**
 * Reads the PSA's PSGC publication workbook (Philippine Standard Geographic Code).
 *
 * The workbook has one sheet with a header row like:
 *   10-digit PSGC | Name | Correspondence Code | Geographic Level | Old names | ...
 * Geographic levels: Reg, Prov, Dist (NCR districts), City, Mun, SubMun, SGU, Bgy.
 * Parents are derived from the 10-digit code: RR PPP MM BBB.
 */

export type ProvinceKindValue = 'PROVINCE' | 'DISTRICT';
export type MunicipalityKindValue = 'CITY' | 'MUNICIPALITY' | 'SUB_MUNICIPALITY';

export interface PsgcRegion {
  code: string;
  name: string;
}
export interface PsgcProvince {
  code: string;
  name: string;
  kind: ProvinceKindValue;
  regionCode: string;
}
export interface PsgcMunicipality {
  code: string;
  name: string;
  kind: MunicipalityKindValue;
  regionCode: string;
  /** Null for independent cities, which have no province row. */
  provinceCode: string | null;
}
export interface PsgcBarangay {
  code: string;
  name: string;
  municipalityCode: string;
}

export interface PsgcData {
  regions: PsgcRegion[];
  provinces: PsgcProvince[];
  municipalities: PsgcMunicipality[];
  barangays: PsgcBarangay[];
  /** Rows skipped, with the reason, for the import report. */
  skipped: Array<{ code: string; name: string; reason: string }>;
}

export interface PsgcRow {
  code: string;
  name: string;
  level: string;
}

/** Codes may arrive as numbers, which drop the leading zero of regions 01–09. */
export function normalizeCode(raw: unknown): string | null {
  if (raw == null) return null;
  const digits = String(
    typeof raw === 'object' && 'result' in (raw as object)
      ? (raw as { result: unknown }).result
      : raw,
  )
    .trim()
    .replace(/\D/g, '');
  if (digits.length === 0 || digits.length > 10) return null;
  return digits.padStart(10, '0');
}

export const regionOf = (code: string) => `${code.slice(0, 2)}00000000`;
export const provinceOf = (code: string) => `${code.slice(0, 5)}00000`;
export const municipalityOf = (code: string) => `${code.slice(0, 7)}000`;

/** Turns flat PSGC rows into the four levels, linking each row to its parent. */
export function classifyRows(rows: readonly PsgcRow[]): PsgcData {
  const data: PsgcData = {
    regions: [],
    provinces: [],
    municipalities: [],
    barangays: [],
    skipped: [],
  };
  const level = (row: PsgcRow) => row.level.trim().toLowerCase();

  for (const row of rows) {
    const l = level(row);
    if (l === 'reg') data.regions.push({ code: row.code, name: row.name });
  }
  const regionCodes = new Set(data.regions.map((r) => r.code));

  for (const row of rows) {
    const l = level(row);
    if (l !== 'prov' && l !== 'dist') continue;
    const regionCode = regionOf(row.code);
    if (!regionCodes.has(regionCode)) {
      data.skipped.push({ code: row.code, name: row.name, reason: 'no region' });
      continue;
    }
    data.provinces.push({
      code: row.code,
      name: row.name,
      kind: l === 'dist' ? 'DISTRICT' : 'PROVINCE',
      regionCode,
    });
  }
  const provinceCodes = new Set(data.provinces.map((p) => p.code));

  const municipalityKinds: Record<string, MunicipalityKindValue> = {
    city: 'CITY',
    mun: 'MUNICIPALITY',
    submun: 'SUB_MUNICIPALITY',
    sgu: 'MUNICIPALITY',
  };
  for (const row of rows) {
    const kind = municipalityKinds[level(row)];
    if (!kind) continue;
    const regionCode = regionOf(row.code);
    if (!regionCodes.has(regionCode)) {
      data.skipped.push({ code: row.code, name: row.name, reason: 'no region' });
      continue;
    }
    const provinceCode = provinceOf(row.code);
    data.municipalities.push({
      code: row.code,
      name: row.name,
      kind,
      regionCode,
      provinceCode:
        provinceCodes.has(provinceCode) && provinceCode !== row.code ? provinceCode : null,
    });
  }
  const municipalityCodes = new Set(data.municipalities.map((m) => m.code));

  for (const row of rows) {
    if (level(row) !== 'bgy') continue;
    // Usually the 7-digit parent; cities coded at province level (e.g. in NCR) use the 5-digit one.
    const parent = [municipalityOf(row.code), provinceOf(row.code)].find((code) =>
      municipalityCodes.has(code),
    );
    if (!parent) {
      data.skipped.push({ code: row.code, name: row.name, reason: 'no city or municipality' });
      continue;
    }
    data.barangays.push({ code: row.code, name: row.name, municipalityCode: parent });
  }

  return data;
}

function cellText(value: ExcelJS.CellValue): string {
  if (value == null) return '';
  if (typeof value === 'object') {
    if ('richText' in value) return value.richText.map((part) => part.text).join('');
    if ('result' in value) return String(value.result ?? '');
    if ('text' in value) return String(value.text);
  }
  return String(value);
}

/** Reads the PSA workbook at `path`. Finds the header row and columns by their titles. */
export async function readPsgcWorkbook(path: string): Promise<PsgcData> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(path);

  for (const sheet of workbook.worksheets) {
    let header: { row: number; code: number; name: number; level: number } | null = null;

    for (let r = 1; r <= Math.min(sheet.rowCount, 15) && !header; r++) {
      const titles = new Map<string, number>();
      sheet
        .getRow(r)
        .eachCell((cell, col) => titles.set(cellText(cell.value).trim().toLowerCase(), col));
      const find = (test: (t: string) => boolean) => [...titles].find(([t]) => test(t))?.[1];
      const code = find((t) => t.includes('psgc') && !t.includes('old'));
      const name = find((t) => t === 'name' || t.startsWith('name'));
      const level = find((t) => t.includes('geographic level') || t === 'level');
      if (code && name && level) header = { row: r, code, name, level };
    }
    if (!header) continue;

    const rows: PsgcRow[] = [];
    for (let r = header.row + 1; r <= sheet.rowCount; r++) {
      const row = sheet.getRow(r);
      const code = normalizeCode(row.getCell(header.code).value);
      const name = cellText(row.getCell(header.name).value).trim();
      const level = cellText(row.getCell(header.level).value).trim();
      if (code && name && level) rows.push({ code, name, level });
    }
    return classifyRows(rows);
  }

  throw new Error(
    `No PSGC sheet found in ${path}. Expected a header row with "10-digit PSGC", "Name" and "Geographic Level".`,
  );
}
