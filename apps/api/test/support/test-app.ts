import type { Type } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { AppModule } from '../../src/app.module.js';
import { EMAIL_SENDER, type OutgoingEmail } from '../../src/common/email/email-sender.js';
import { SecretsService } from '../../src/common/security/secrets.service.js';
import { configureApp } from '../../src/configure-app.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { FakePrisma } from './fake-prisma.js';

export const PASSWORD = 'correct horse battery';
/** Low cost keeps tests fast; the API itself hashes at cost 12. */
const PASSWORD_HASH = bcrypt.hashSync(PASSWORD, 4);

export interface TestApp {
  app: NestExpressApplication;
  db: FakePrisma;
  emails: OutgoingEmail[];
  jwt: JwtService;
  secrets: SecretsService;
  /** A request from its own IP, so per-IP rate limits do not leak between tests. */
  http: (ip?: string) => ReturnType<typeof agentFor>;
  close: () => Promise<void>;
}

export function agentFor(app: NestExpressApplication, ip: string) {
  const server = app.getHttpServer();
  const wrap = (method: 'get' | 'post' | 'patch' | 'put' | 'delete') => (url: string) =>
    request(server)[method](url).set('X-Forwarded-For', ip);
  return {
    get: wrap('get'),
    post: wrap('post'),
    patch: wrap('patch'),
    put: wrap('put'),
    delete: wrap('delete'),
  };
}

let ipCounter = 0;

export async function createTestApp(extra: { controllers?: Type[] } = {}): Promise<TestApp> {
  const db = new FakePrisma();
  const emails: OutgoingEmail[] = [];
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    controllers: extra.controllers ?? [],
  })
    .overrideProvider(PrismaService)
    .useValue(db)
    .overrideProvider(EMAIL_SENDER)
    .useValue({ send: async (email: OutgoingEmail) => void emails.push(email) })
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();

  return {
    app,
    db,
    emails,
    jwt: app.get(JwtService),
    secrets: app.get(SecretsService),
    http: (ip = `10.0.${Math.floor(++ipCounter / 250)}.${ipCounter % 250}`) => agentFor(app, ip),
    close: () => app.close(),
  };
}

/** A location chain and an ACTIVE workspace (Tawiran-like, made-up ids). */
export function seedWorkspace(
  db: FakePrisma,
  status: 'ACTIVE' | 'PENDING' | 'SUSPENDED' = 'ACTIVE',
) {
  const region = db.seed('region', { psgcCode: '1700000000', name: 'MIMAROPA Region' });
  const province = db.seed('province', {
    psgcCode: '1704000000',
    name: 'Marinduque',
    regionId: region.id,
  });
  const municipality = db.seed('municipality', {
    psgcCode: '1704005000',
    name: 'Santa Cruz',
    regionId: region.id,
    provinceId: province.id,
  });
  const barangay = db.seed('barangay', {
    psgcCode: `17040050${String(db.table('barangay').length + 1).padStart(2, '0')}`,
    name: 'Tawiran',
    municipalityId: municipality.id,
    slug: `ws-${db.table('barangay').length + 1}`,
    workspaceStatus: status,
  });
  return { region, province, municipality, barangay };
}

export function seedUser(db: FakePrisma, data: Record<string, unknown>) {
  return db.seed('user', {
    passwordHash: PASSWORD_HASH,
    firstName: 'Demo',
    lastName: 'User',
    emailVerifiedAt: new Date(),
    ...data,
  });
}

/** Reads the refresh cookie value from a response. */
export function refreshCookie(res: { headers: Record<string, unknown> }): string | undefined {
  const cookies = (res.headers['set-cookie'] as string[] | undefined) ?? [];
  const raw = cookies.find((c) => c.startsWith('esk_refresh='));
  const value = raw?.split(';')[0]?.slice('esk_refresh='.length);
  return value || undefined;
}

/** The 6-digit code in the last email sent to an address. */
export function lastCode(emails: OutgoingEmail[], to: string): string {
  const email = [...emails].reverse().find((e) => e.to === to);
  const code = email?.text.match(/\b\d{6}\b/)?.[0];
  if (!code) throw new Error(`No code emailed to ${to}`);
  return code;
}
