/**
 * pnpm db:seed
 *
 * 1. Locations: the PSA PSGC workbook in seed/data/*.xlsx, or the Marinduque sample
 *    when no workbook is there. Runs in every environment.
 * 2. Sample workspace (Tawiran): outside production only.
 * 3. Development accounts: outside production, and only when SEED_DEV_PASSWORD is set.
 */
/* eslint-disable no-console -- a command-line script reports to the terminal. */
import { readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { config as loadEnv } from 'dotenv';
import { createPrismaClient } from '../src/client.js';
import { importLocations } from './locations.js';
import { marinduqueSample } from './marinduque-sample.js';
import { readPsgcWorkbook } from './psgc.js';
import { DEV_ACCOUNT_EMAILS, seedDevAccounts, seedSampleWorkspace } from './workspace.js';

loadEnv({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true });

const dataDir = fileURLToPath(new URL('./data/', import.meta.url));

async function findWorkbook(): Promise<string | null> {
  const files = await readdir(dataDir).catch(() => [] as string[]);
  const workbooks = files.filter((f) => /\.xlsx$/i.test(f) && !f.startsWith('~$')).sort();
  if (workbooks.length > 1) {
    throw new Error(
      `Found ${workbooks.length} workbooks in seed/data/. Keep only the latest PSGC file.`,
    );
  }
  return workbooks[0] ? `${dataDir}${workbooks[0]}` : null;
}

async function main() {
  const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is not set.');
  const production = process.env.NODE_ENV === 'production';
  const prisma = createPrismaClient({ connectionString });

  try {
    const workbook = await findWorkbook();
    const data = workbook ? await readPsgcWorkbook(workbook) : marinduqueSample;
    console.log(
      workbook
        ? `Locations: reading ${workbook}`
        : 'Locations: no PSGC workbook in seed/data/, using the Marinduque sample.',
    );
    console.log(
      `  ${data.regions.length} regions, ${data.provinces.length} provinces/districts, ` +
        `${data.municipalities.length} cities/municipalities, ${data.barangays.length} barangays`,
    );
    if (data.skipped.length > 0) {
      console.warn(`  Skipped ${data.skipped.length} rows:`);
      for (const s of data.skipped.slice(0, 20))
        console.warn(`    ${s.code} ${s.name}: ${s.reason}`);
    }

    const report = await importLocations(prisma, data);
    for (const [level, r] of Object.entries(report)) {
      console.log(`  ${level}: ${r.created} created, ${r.updated} updated`);
    }

    if (production) {
      console.log('Production: skipping the sample workspace and development accounts.');
      return;
    }

    const barangay = await seedSampleWorkspace(prisma);
    console.log(
      `Sample workspace: ${barangay.name}, ${barangay.municipality.name} (slug: tawiran)`,
    );

    const password = process.env.SEED_DEV_PASSWORD;
    if (password) {
      const count = await seedDevAccounts(prisma, barangay, password);
      console.log(`Development accounts (${count}), password from SEED_DEV_PASSWORD:`);
      for (const email of DEV_ACCOUNT_EMAILS) console.log(`  ${email}`);
    } else {
      console.log(
        'Development accounts: skipped. Set SEED_DEV_PASSWORD (12+ characters) in .env to create them.',
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
