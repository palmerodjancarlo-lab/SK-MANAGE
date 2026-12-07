import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import type { Role, SealKind } from '../src/generated/prisma/enums.js';
import { defaultListRows } from '../src/defaults.js';
import { manilaYear } from './time.js';

/**
 * The sample workspace for development and demos: Barangay Tawiran, Santa Cruz,
 * Marinduque. Its seals are sample data (DESIGN_BRIEF.md). Real workspaces are
 * created through onboarding, never by the seed.
 */
const SAMPLE = {
  barangay: 'Tawiran',
  municipality: 'Santa Cruz',
  province: 'Marinduque',
  slug: 'tawiran',
  sitios: ['Ibaba', 'Biglang Awa', 'Ilaya', 'Central 1', 'Central 2', 'Sikatuna', 'Cabatuan'],
  seals: [
    { kind: 'BARANGAY', file: 'barangay-tawiran.png' },
    { kind: 'SK', file: 'sk-tawiran.png' },
    { kind: 'MUNICIPALITY', file: 'municipality-santa-cruz.png' },
  ] satisfies Array<{ kind: SealKind; file: string }>,
};

/** Development sign-ins, one per role. Created only outside production. */
const DEV_ACCOUNTS: Array<{
  role: Role;
  email: string;
  lastName: string;
  scope: 'none' | 'municipality' | 'workspace';
}> = [
  { role: 'SUPER_ADMIN', email: 'super@esk.test', lastName: 'Super Admin', scope: 'none' },
  {
    role: 'MUNICIPAL_ADMIN',
    email: 'municipal@esk.test',
    lastName: 'Municipal Admin',
    scope: 'municipality',
  },
  {
    role: 'WORKSPACE_ADMIN',
    email: 'admin@tawiran.test',
    lastName: 'Workspace Admin',
    scope: 'workspace',
  },
  {
    role: 'SK_CHAIRPERSON',
    email: 'chair@tawiran.test',
    lastName: 'Chairperson',
    scope: 'workspace',
  },
  {
    role: 'SK_SECRETARY',
    email: 'secretary@tawiran.test',
    lastName: 'Secretary',
    scope: 'workspace',
  },
  {
    role: 'SK_TREASURER',
    email: 'treasurer@tawiran.test',
    lastName: 'Treasurer',
    scope: 'workspace',
  },
  { role: 'SK_KAGAWAD', email: 'kagawad@tawiran.test', lastName: 'Kagawad', scope: 'workspace' },
];

export const DEV_ACCOUNT_EMAILS = DEV_ACCOUNTS.map((a) => a.email);

const asset = (file: string) =>
  fileURLToPath(new URL(`../seed-assets/tawiran/${file}`, import.meta.url));

export async function seedSampleWorkspace(prisma: PrismaClient) {
  const barangay = await prisma.barangay.findFirst({
    where: {
      name: SAMPLE.barangay,
      municipality: { name: SAMPLE.municipality, province: { name: SAMPLE.province } },
    },
    include: { municipality: true },
  });
  if (!barangay) {
    throw new Error(
      `Barangay ${SAMPLE.barangay}, ${SAMPLE.municipality}, ${SAMPLE.province} is not in the locations. Import the PSGC first.`,
    );
  }

  const slugOwner = await prisma.barangay.findUnique({ where: { slug: SAMPLE.slug } });
  if (slugOwner && slugOwner.id !== barangay.id) {
    throw new Error(`The slug "${SAMPLE.slug}" already belongs to another barangay.`);
  }

  await prisma.barangay.update({
    where: { id: barangay.id },
    data: { slug: SAMPLE.slug, workspaceStatus: 'ACTIVE' },
  });

  await prisma.workspaceSettings.upsert({
    where: { barangayId: barangay.id },
    create: { barangayId: barangay.id, fiscalYear: manilaYear() },
    update: {},
  });

  for (const seal of SAMPLE.seals) {
    const bytes = await readFile(asset(seal.file));
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    const current = await prisma.seal.findUnique({
      where: { barangayId_kind: { barangayId: barangay.id, kind: seal.kind } },
      include: { file: { select: { sha256: true } } },
    });
    if (current?.file.sha256 === sha256) continue;

    const file = await prisma.storedFile.create({
      data: {
        barangayId: barangay.id,
        purpose: 'seal',
        fileName: seal.file,
        mimeType: 'image/png',
        sizeBytes: bytes.length,
        sha256,
        visibility: 'PUBLIC',
        bytes,
      },
    });
    await prisma.seal.upsert({
      where: { barangayId_kind: { barangayId: barangay.id, kind: seal.kind } },
      create: { barangayId: barangay.id, kind: seal.kind, fileId: file.id },
      update: { fileId: file.id },
    });
  }

  await prisma.listItem.createMany({ data: defaultListRows(barangay.id), skipDuplicates: true });
  await prisma.listItem.createMany({
    data: SAMPLE.sitios.map((label, sortOrder) => ({
      barangayId: barangay.id,
      listKey: 'SITIO' as const,
      label,
      sortOrder,
    })),
    skipDuplicates: true,
  });

  return barangay;
}

/**
 * One account per staff role, all with the password in SEED_DEV_PASSWORD. Refuses to
 * run in production. Existing accounts keep their password unless it is missing.
 */
export async function seedDevAccounts(
  prisma: PrismaClient,
  barangay: { id: string; municipalityId: string },
  password: string,
) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Development accounts are never created in production.');
  }
  if (password.length < 12) throw new Error('SEED_DEV_PASSWORD must be at least 12 characters.');

  const passwordHash = await bcrypt.hash(password, 12);
  const now = new Date();
  for (const account of DEV_ACCOUNTS) {
    await prisma.user.upsert({
      where: { email: account.email },
      create: {
        email: account.email,
        passwordHash,
        firstName: 'Demo',
        lastName: account.lastName,
        role: account.role,
        barangayId: account.scope === 'workspace' ? barangay.id : null,
        municipalityId: account.scope === 'municipality' ? barangay.municipalityId : null,
        emailVerifiedAt: now,
      },
      update: {},
    });
  }
  return DEV_ACCOUNTS.length;
}
