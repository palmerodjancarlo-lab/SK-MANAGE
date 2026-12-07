import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import bcrypt from 'bcryptjs';
import { manilaDate } from '@esk/types';
import { MESSAGES } from '@esk/validation';
import { AppModule } from '../../src/app.module.js';
import { EMAIL_SENDER, type OutgoingEmail } from '../../src/common/email/email-sender.js';
import { configureApp } from '../../src/configure-app.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { agentFor } from '../support/test-app.js';

/**
 * The main Phase 2 flows, end to end, against a real PostgreSQL database (the Neon
 * `test` branch, emptied before the run). Each step builds on the one before.
 */
const PDF = Buffer.from('%PDF-1.7\n% integration test proof\n');
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(128, 7),
]);
const PASSWORD = 'integration test password';

type Row = Record<string, unknown> & { id: string };

describe('Phase 2 workspace flows (real database)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  const emails: OutgoingEmail[] = [];
  let ip = 0;
  const http = () => agentFor(app, `10.77.${Math.floor(++ip / 250)}.${ip % 250}`);

  const tokens: Record<string, string> = {};
  const as = (who: string) => ({ Authorization: `Bearer ${tokens[who]}` });
  const today = manilaDate();
  const plusYears = (date: string, years: number) =>
    `${Number(date.slice(0, 4)) + years}${date.slice(4)}`;
  const email = (name: string) => `${name}@int.esk.test`;

  // Filled in by the steps.
  let barangayId = '';
  let requestId = '';
  const users: Record<string, string> = {};

  function inviteToken(to: string): string {
    const mail = [...emails].reverse().find((e) => e.to === to && e.text.includes('/invite/'));
    const raw = mail?.text.match(/\/invite\/(\S+)/)?.[1];
    if (!raw) throw new Error(`No invite emailed to ${to}`);
    return decodeURIComponent(raw);
  }

  async function acceptInvite(to: string, firstName: string) {
    const res = await http()
      .post('/api/v1/auth/invites/accept')
      .send({ token: inviteToken(to), firstName, lastName: 'Integration', password: PASSWORD })
      .expect(200);
    return res.body.data as { accessToken: string; user: Row };
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(EMAIL_SENDER)
      .useValue({ send: async (mail: OutgoingEmail) => void emails.push(mail) })
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    // No route creates the first super admin: it is made in the database, as in production.
    await prisma.user.create({
      data: {
        email: email('super'),
        passwordHash: await bcrypt.hash(PASSWORD, 4),
        firstName: 'Super',
        lastName: 'Admin',
        role: 'SUPER_ADMIN',
        emailVerifiedAt: new Date(),
      },
    });
    const login = await http()
      .post('/api/v1/auth/login')
      .send({ email: email('super'), password: PASSWORD })
      .expect(200);
    tokens.super = login.body.data.accessToken;
  });

  afterAll(async () => {
    await app?.close();
  });

  it('finds a barangay without a workspace through the public locations', async () => {
    const regions = await http().get('/api/v1/locations/regions').expect(200);
    const region = regions.body.data[0] as Row;
    const provinces = await http()
      .get(`/api/v1/locations/provinces?regionId=${region.id}`)
      .expect(200);
    const province = provinces.body.data[0] as Row;
    const towns = await http()
      .get(`/api/v1/locations/municipalities?provinceId=${province.id}`)
      .expect(200);
    for (const town of towns.body.data as Row[]) {
      const res = await http()
        .get(`/api/v1/locations/barangays?municipalityId=${town.id}`)
        .expect(200);
      const free = (res.body.data as Row[]).find((b) => b.workspace === null);
      if (free) {
        barangayId = free.id;
        break;
      }
    }
    expect(barangayId).not.toBe('');
  });

  it('takes an onboarding request with proof', async () => {
    const res = await http()
      .post('/api/v1/onboarding')
      .field('barangayId', barangayId)
      .field('requesterName', 'Maria Integration')
      .field('requesterEmail', email('chair'))
      .attach('proof', PDF, 'oath.pdf')
      .expect(201);
    requestId = res.body.data.id;
    const barangay = await prisma.barangay.findUniqueOrThrow({ where: { id: barangayId } });
    expect(barangay.workspaceStatus).toBe('PENDING');
    await vi.waitFor(() => expect(emails.some((e) => e.to === email('chair'))).toBe(true));

    const again = await http()
      .post('/api/v1/onboarding')
      .field('barangayId', barangayId)
      .field('requesterName', 'Someone Else')
      .field('requesterEmail', email('other'))
      .attach('proof', PDF, 'oath.pdf')
      .expect(409);
    expect(again.body.message).toBe(MESSAGES.onboarding.hasWorkspace);
  });

  it('approves it: workspace, settings, default lists and the Chairperson invite', async () => {
    const proof = await http()
      .get(`/api/v1/admin/onboarding/${requestId}/proof`)
      .set(as('super'))
      .expect(200);
    expect(Buffer.from(proof.body as Buffer).equals(PDF)).toBe(true);

    const res = await http()
      .post(`/api/v1/admin/onboarding/${requestId}/approve`)
      .set(as('super'))
      .expect(200);
    expect(res.body.data.emailSent).toBe(true);

    const barangay = await prisma.barangay.findUniqueOrThrow({ where: { id: barangayId } });
    expect(barangay.workspaceStatus).toBe('ACTIVE');
    expect(barangay.slug).toEqual(expect.any(String));
    const settings = await prisma.workspaceSettings.findUniqueOrThrow({ where: { barangayId } });
    expect(settings.fiscalYear).toBe(Number(today.slice(0, 4)));
    expect(await prisma.listItem.count({ where: { barangayId } })).toBeGreaterThan(20);
  });

  it('the requester accepts the invite and becomes SK Chairperson', async () => {
    const accepted = await acceptInvite(email('chair'), 'Maria');
    expect(accepted.user).toMatchObject({ role: 'SK_CHAIRPERSON', barangay: { id: barangayId } });
    tokens.chair = accepted.accessToken;
    users.chair = accepted.user.id;
    await http()
      .post('/api/v1/auth/login')
      .send({ email: email('chair'), password: PASSWORD })
      .expect(200);
  });

  it('saves settings, money settings and seals', async () => {
    const settings = await http()
      .patch('/api/v1/workspace/settings')
      .set(as('chair'))
      .send({ areaLabel: 'Purok' })
      .expect(200);
    expect(settings.body.data.settings).toMatchObject({
      areaLabel: 'Purok',
      capitalOutlayMinimum: '50000.00',
      psLimitPercent: '25.00',
    });

    const money = await http()
      .patch('/api/v1/workspace/settings/budget')
      .set(as('chair'))
      .send({ skFundAmount: '250000.50' })
      .expect(200);
    expect(money.body.data.settings.skFundAmount).toBe('250000.50');
    const stored = await prisma.workspaceSettings.findUniqueOrThrow({ where: { barangayId } });
    expect(stored.skFundAmount?.toFixed(2)).toBe('250000.50');

    for (const kind of ['barangay', 'sk', 'municipality']) {
      const seal = await http()
        .put(`/api/v1/workspace/seals/${kind}`)
        .set(as('chair'))
        .attach('file', PNG, `${kind}.png`)
        .expect(200);
      const file = await http().get(seal.body.data.url).expect(200);
      expect(Buffer.from(file.body as Buffer).equals(PNG)).toBe(true);
    }
  });

  it('renames a sitio on every youth record and keeps items that are in use', async () => {
    const added = await http()
      .post('/api/v1/workspace/lists/sitio')
      .set(as('chair'))
      .send({ label: 'Ibaba' })
      .expect(201);
    const youth = await prisma.youthProfile.create({
      data: {
        barangayId,
        firstName: 'Juan',
        lastName: 'Integration',
        sex: 'MALE',
        birthdate: new Date('2005-06-15'),
        civilStatus: 'Single',
        sitioPurok: 'Ibaba',
        youthClassification: 'In-school youth',
      },
    });

    await http()
      .patch(`/api/v1/workspace/list-items/${added.body.data.id}`)
      .set(as('chair'))
      .send({ label: 'Ibaba Proper' })
      .expect(200);
    const renamed = await prisma.youthProfile.findUniqueOrThrow({ where: { id: youth.id } });
    expect(renamed.sitioPurok).toBe('Ibaba Proper');

    const duplicate = await http()
      .post('/api/v1/workspace/lists/sitio')
      .set(as('chair'))
      .send({ label: ' ibaba proper ' })
      .expect(409);
    expect(duplicate.body.message).toBe(MESSAGES.lists.duplicate);
    const removal = await http()
      .delete(`/api/v1/workspace/list-items/${added.body.data.id}`)
      .set(as('chair'))
      .expect(409);
    expect(removal.body.message).toBe(MESSAGES.lists.inUse(1));
  });

  it('invites the Kagawad and the Secretary, who accept', async () => {
    for (const [name, role] of [
      ['kagawad', 'SK_KAGAWAD'],
      ['secretary', 'SK_SECRETARY'],
    ] as const) {
      await http()
        .post('/api/v1/workspace/invites')
        .set(as('chair'))
        .send({ email: email(name), role })
        .expect(201);
      const accepted = await acceptInvite(email(name), name === 'kagawad' ? 'Pedro' : 'Ana');
      expect(accepted.user.role).toBe(role);
      tokens[name] = accepted.accessToken;
      users[name] = accepted.user.id;
    }
    const second = await http()
      .post('/api/v1/workspace/invites')
      .set(as('chair'))
      .send({ email: email('secretary2'), role: 'SK_SECRETARY' })
      .expect(409);
    expect(second.body.message).toBe(MESSAGES.users.seatTaken('SK Secretary'));
  });

  it('hands over to the incoming council', async () => {
    const terms = '/api/v1/workspace/council/terms';
    const current = await http()
      .post(terms)
      .set(as('chair'))
      .send({
        label: 'Current',
        startsOn: '2023-11-20',
        endsOn: plusYears(today, 1),
        status: 'ACTIVE',
      })
      .expect(201);
    expect(current.body.data).toMatchObject({
      startsOn: '2023-11-20',
      status: 'ACTIVE',
      officials: [],
    });
    const renamed = await http()
      .patch(`${terms}/${current.body.data.id}`)
      .set(as('chair'))
      .send({ label: '2023 to now' })
      .expect(200);
    expect(renamed.body.data).toMatchObject({ label: '2023 to now', startsOn: '2023-11-20' });
    const seat = (termId: string, body: Record<string, unknown>) =>
      http()
        .post(`${terms}/${termId}/officials`)
        .set(as('chair'))
        .send({ kind: 'ELECTED', firstName: 'X', lastName: 'Integration', ...body })
        .expect(201);
    await seat(current.body.data.id, { position: 'CHAIRPERSON', userId: users.chair });
    await seat(current.body.data.id, { position: 'KAGAWAD', userId: users.kagawad });

    const incoming = await http()
      .post(terms)
      .set(as('chair'))
      .send({ label: 'Incoming', startsOn: today, endsOn: plusYears(today, 3), status: 'INCOMING' })
      .expect(201);
    // The outgoing Kagawad was elected Chairperson; one new Kagawad.
    await seat(incoming.body.data.id, { position: 'CHAIRPERSON', userId: users.kagawad });
    await seat(incoming.body.data.id, { position: 'KAGAWAD', email: email('newkagawad') });

    const res = await http()
      .post(`${terms}/${incoming.body.data.id}/start`)
      .set(as('chair'))
      .expect(200);
    expect(res.body.data).toMatchObject({
      deactivated: 1,
      linked: 1,
      invited: 1,
      emailsSent: 1,
      skipped: [],
    });

    const oldChair = await prisma.user.findUniqueOrThrow({ where: { id: users.chair } });
    expect(oldChair.isActive).toBe(false);
    const newChair = await prisma.user.findUniqueOrThrow({ where: { id: users.kagawad } });
    expect(newChair).toMatchObject({ isActive: true, role: 'SK_CHAIRPERSON' });
    const statuses = await prisma.councilTerm.findMany({
      where: { barangayId },
      orderBy: { startsOn: 'desc' },
      select: { status: true },
    });
    expect(statuses.map((t) => t.status)).toEqual(['ACTIVE', 'PAST']);

    const refused = await http().get('/api/v1/auth/me').set(as('chair')).expect(401);
    expect(refused.body.message).toBe(MESSAGES.auth.deactivated);
    expect(inviteToken(email('newkagawad'))).toEqual(expect.any(String));
    tokens.chair = tokens.kagawad!;
  });

  it('deactivates, archives and restores an account', async () => {
    const user = `/api/v1/workspace/users/${users.secretary}`;
    await http().post(`${user}/deactivate`).set(as('chair')).expect(200);
    await http().get('/api/v1/auth/me').set(as('secretary')).expect(401);

    await http()
      .post(`${user}/archive`)
      .set(as('chair'))
      .send({ reason: 'Moved to Manila' })
      .expect(200);
    const archive = await http().get('/api/v1/workspace/archive').set(as('chair')).expect(200);
    expect(archive.body.data.users).toEqual([
      expect.objectContaining({
        id: users.secretary,
        archiveReason: 'Moved to Manila',
        archivedByName: 'Pedro Integration',
      }),
    ]);

    const restored = await http().post(`${user}/restore`).set(as('chair')).expect(200);
    expect(restored.body.data).toMatchObject({ archivedAt: null, isActive: false });
    await http().post(`${user}/activate`).set(as('chair')).expect(200);
    await http()
      .post('/api/v1/auth/login')
      .send({ email: email('secretary'), password: PASSWORD })
      .expect(200);
  });

  it('records every step in the Audit Logs of this barangay only', async () => {
    const res = await http()
      .get('/api/v1/workspace/audit-logs?limit=100')
      .set(as('chair'))
      .expect(200);
    const logs = res.body.data as Array<Row & { action: string; barangayId: string }>;
    expect(logs.every((l) => l.barangayId === barangayId)).toBe(true);
    const actions = new Set(logs.map((l) => l.action));
    for (const action of [
      'onboarding.requested',
      'onboarding.approved',
      'invite.accepted',
      'settings.updated',
      'settings.budget_updated',
      'seal.added',
      'list.item_added',
      'list.item_renamed',
      'invite.created',
      'council.term_created',
      'council.term_started',
      'user.deactivated',
      'user.archived',
      'user.restored',
      'user.activated',
    ]) {
      expect(actions, action).toContain(action);
    }
    const settings = logs.find((l) => l.action === 'settings.updated');
    expect(settings).toMatchObject({
      before: { areaLabel: 'Sitio' },
      after: { areaLabel: 'Purok' },
    });

    await http().get('/api/v1/workspace/audit-logs').set(as('secretary')).expect(403);
    const system = await http()
      .get(`/api/v1/admin/audit-logs?barangayId=${barangayId}&action=onboarding`)
      .set(as('super'))
      .expect(200);
    expect(system.body.meta.total).toBe(2);
  });
});
