import type { PrismaClient } from '../src/generated/prisma/client.js';
import type { PsgcData } from './psgc.js';

const BATCH = 1000;

function chunks<T>(rows: readonly T[], size = BATCH): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
}

export interface LevelReport {
  created: number;
  updated: number;
}

/**
 * Loads PSGC data. Safe to run again, e.g. with a newer PSA publication: rows are
 * matched by PSGC code, changed names or parents are updated, and existing ids never
 * change, so workspaces stay linked. Rows the PSA drops are kept (a workspace may
 * still point at them).
 */
export async function importLocations(prisma: PrismaClient, data: PsgcData) {
  const report = {
    regions: { created: 0, updated: 0 },
    provinces: { created: 0, updated: 0 },
    municipalities: { created: 0, updated: 0 },
    barangays: { created: 0, updated: 0 },
  } satisfies Record<string, LevelReport>;

  // Regions and provinces are few: compare and write one by one.
  const regions = new Map((await prisma.region.findMany()).map((r) => [r.psgcCode, r]));
  const regionIds = new Map<string, string>();
  for (const r of data.regions) {
    const existing = regions.get(r.code);
    if (!existing) {
      const row = await prisma.region.create({ data: { psgcCode: r.code, name: r.name } });
      regionIds.set(r.code, row.id);
      report.regions.created++;
      continue;
    }
    regionIds.set(r.code, existing.id);
    if (existing.name !== r.name) {
      await prisma.region.update({ where: { id: existing.id }, data: { name: r.name } });
      report.regions.updated++;
    }
  }

  const provinces = new Map((await prisma.province.findMany()).map((p) => [p.psgcCode, p]));
  const provinceIds = new Map<string, string>();
  for (const p of data.provinces) {
    const fields = { name: p.name, kind: p.kind, regionId: regionIds.get(p.regionCode)! };
    const existing = provinces.get(p.code);
    if (!existing) {
      const row = await prisma.province.create({ data: { psgcCode: p.code, ...fields } });
      provinceIds.set(p.code, row.id);
      report.provinces.created++;
      continue;
    }
    provinceIds.set(p.code, existing.id);
    if (
      existing.name !== fields.name ||
      existing.kind !== fields.kind ||
      existing.regionId !== fields.regionId
    ) {
      await prisma.province.update({ where: { id: existing.id }, data: fields });
      report.provinces.updated++;
    }
  }

  // Municipalities and barangays: compare in memory, create new rows in batches.
  const municipalities = new Map(
    (
      await prisma.municipality.findMany({
        select: {
          id: true,
          psgcCode: true,
          name: true,
          kind: true,
          regionId: true,
          provinceId: true,
        },
      })
    ).map((m) => [m.psgcCode, m]),
  );
  const newMunicipalities = [];
  for (const m of data.municipalities) {
    const fields = {
      name: m.name,
      kind: m.kind,
      regionId: regionIds.get(m.regionCode)!,
      provinceId: m.provinceCode ? (provinceIds.get(m.provinceCode) ?? null) : null,
    };
    const existing = municipalities.get(m.code);
    if (!existing) {
      newMunicipalities.push({ psgcCode: m.code, ...fields });
    } else if (
      existing.name !== fields.name ||
      existing.kind !== fields.kind ||
      existing.regionId !== fields.regionId ||
      existing.provinceId !== fields.provinceId
    ) {
      await prisma.municipality.update({ where: { id: existing.id }, data: fields });
      report.municipalities.updated++;
    }
  }
  for (const batch of chunks(newMunicipalities)) {
    report.municipalities.created += (
      await prisma.municipality.createMany({ data: batch, skipDuplicates: true })
    ).count;
  }
  const municipalityIds = new Map(
    (await prisma.municipality.findMany({ select: { id: true, psgcCode: true } })).map((m) => [
      m.psgcCode,
      m.id,
    ]),
  );

  const barangays = new Map(
    (
      await prisma.barangay.findMany({
        select: { id: true, psgcCode: true, name: true, municipalityId: true },
      })
    ).map((b) => [b.psgcCode, b]),
  );
  const newBarangays = [];
  for (const b of data.barangays) {
    const municipalityId = municipalityIds.get(b.municipalityCode);
    if (!municipalityId) continue;
    const existing = barangays.get(b.code);
    if (!existing) {
      newBarangays.push({ psgcCode: b.code, name: b.name, municipalityId });
    } else if (existing.name !== b.name || existing.municipalityId !== municipalityId) {
      await prisma.barangay.update({
        where: { id: existing.id },
        data: { name: b.name, municipalityId },
      });
      report.barangays.updated++;
    }
  }
  for (const batch of chunks(newBarangays)) {
    report.barangays.created += (
      await prisma.barangay.createMany({ data: batch, skipDuplicates: true })
    ).count;
  }

  return report;
}
