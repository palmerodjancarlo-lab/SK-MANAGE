import { manilaDate } from '@esk/types';
import { MESSAGES } from '@esk/validation';
import {
  createTestApp,
  lastCode,
  seedUser,
  seedWorkspace,
  type TestApp,
} from './support/test-app.js';

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64),
]);
const PDF = Buffer.from('%PDF-1.7\n% test proof\n');

type Row = Record<string, unknown> & { id: string };

describe('Workspaces', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(() => t.close());

  let n = 0;

  async function bearer(user: Row) {
    return { Authorization: `Bearer ${await t.jwt.signAsync({ sub: user.id, role: user.role })}` };
  }

  /** An active workspace with settings and one account per role. */
  async function workspace() {
    const ws = seedWorkspace(t.db);
    const b = ws.barangay as Row;
    t.db.seed('workspaceSettings', { barangayId: b.id, fiscalYear: 2026 });
    const make = (role: string) =>
      seedUser(t.db, {
        email: `${role.toLowerCase()}${++n}@ws.test`,
        role,
        barangayId: b.id,
      }) as Row;
    const users = {
      chair: make('SK_CHAIRPERSON'),
      secretary: make('SK_SECRETARY'),
      treasurer: make('SK_TREASURER'),
      kagawad: make('SK_KAGAWAD'),
      admin: make('WORKSPACE_ADMIN'),
    };
    return {
      ...ws,
      barangay: b,
      users,
      as: (key: keyof typeof users) => bearer(users[key]),
    };
  }

  function superAdmin() {
    return seedUser(t.db, { email: `super${++n}@esk.test`, role: 'SUPER_ADMIN' }) as Row;
  }

  describe('locations (public)', () => {
    it('walks region → province → municipality → barangay and flags workspaces', async () => {
      const { region, province, municipality, barangay } = seedWorkspace(t.db);
      const regions = await t.http().get('/api/v1/locations/regions').expect(200);
      expect(regions.body.data.some((r: Row) => r.id === region.id)).toBe(true);
      const provinces = await t
        .http()
        .get(`/api/v1/locations/provinces?regionId=${region.id}`)
        .expect(200);
      expect(provinces.body.data).toEqual([
        expect.objectContaining({ id: province.id, name: 'Marinduque' }),
      ]);
      const towns = await t
        .http()
        .get(`/api/v1/locations/municipalities?provinceId=${province.id}`)
        .expect(200);
      expect(towns.body.data).toEqual([expect.objectContaining({ id: municipality.id })]);
      const barangays = await t
        .http()
        .get(`/api/v1/locations/barangays?municipalityId=${municipality.id}`)
        .expect(200);
      expect(barangays.body.data).toEqual([
        expect.objectContaining({
          id: barangay.id,
          workspace: { status: 'ACTIVE', slug: barangay.slug },
        }),
      ]);
    });
  });

  describe('onboarding', () => {
    function freeBarangay() {
      const ws = seedWorkspace(t.db);
      const b = ws.barangay as Row;
      b.workspaceStatus = null;
      b.slug = null;
      return { ...ws, barangay: b };
    }

    function submit(barangayId: string, email: string, proof: Buffer | null = PDF) {
      const req = t
        .http()
        .post('/api/v1/onboarding')
        .field('barangayId', barangayId)
        .field('requesterName', 'Maria Santos')
        .field('requesterEmail', email)
        .field('requesterPhone', '');
      return proof ? req.attach('proof', proof, 'oath.pdf') : req;
    }

    it('takes a request with proof, then refuses a second one for the same barangay', async () => {
      const { barangay } = freeBarangay();
      await submit(barangay.id, `req${++n}@ws.test`).expect(201);
      expect(barangay.workspaceStatus).toBe('PENDING');
      await vi.waitFor(() =>
        expect(t.emails.at(-1)?.subject).toBe('We received your e-SK Manage request'),
      );
      const again = await submit(barangay.id, `other${n}@ws.test`).expect(409);
      expect(again.body.message).toBe(MESSAGES.onboarding.hasWorkspace);
    });

    it('needs a real PDF or image as proof', async () => {
      const { barangay } = freeBarangay();
      const missing = await submit(barangay.id, 'a@ws.test', null).expect(400);
      expect(missing.body.message).toBe(MESSAGES.onboarding.proofRequired);
      const fake = await submit(barangay.id, 'a@ws.test', Buffer.from('MZ not a pdf')).expect(400);
      expect(fake.body.message).toBe(MESSAGES.files.wrongType('PDF, PNG, JPEG or WebP'));
      expect(barangay.workspaceStatus).toBeNull();
    });

    it('approval creates the workspace, lists and settings, and invites the requester as Chairperson', async () => {
      const { barangay } = freeBarangay();
      const email = `chair-req${++n}@ws.test`;
      const created = await submit(barangay.id, email).expect(201);
      const admin = await bearer(superAdmin());
      const id = created.body.data.id as string;

      const proof = await t
        .http()
        .get(`/api/v1/admin/onboarding/${id}/proof`)
        .set(admin)
        .expect(200);
      expect(proof.headers['content-type']).toBe('application/pdf');
      expect(proof.headers['cache-control']).toBe('private, no-store');

      const res = await t
        .http()
        .post(`/api/v1/admin/onboarding/${id}/approve`)
        .set(admin)
        .expect(200);
      expect(res.body.data).toMatchObject({ workspace: { id: barangay.id }, emailSent: true });
      expect(barangay.workspaceStatus).toBe('ACTIVE');
      expect(barangay.slug).toEqual(expect.any(String));
      expect(t.db.table('workspaceSettings').some((s) => s.barangayId === barangay.id)).toBe(true);
      expect(
        t.db.table('listItem').filter((i) => i.barangayId === barangay.id).length,
      ).toBeGreaterThan(20);

      const inviteMail = [...t.emails]
        .reverse()
        .find((e) => e.to === email && e.text.includes('/invite/'))!;
      const token = decodeURIComponent(inviteMail.text.match(/\/invite\/(\S+)/)![1]!);
      const accepted = await t
        .http()
        .post('/api/v1/auth/invites/accept')
        .send({
          token,
          firstName: 'Maria',
          lastName: 'Santos',
          password: 'a strong chair password',
        })
        .expect(200);
      expect(accepted.body.data.user).toMatchObject({
        role: 'SK_CHAIRPERSON',
        barangay: { id: barangay.id },
      });

      await t.http().post(`/api/v1/admin/onboarding/${id}/approve`).set(admin).expect(409);
    });

    it('sends the approval invite again with a new link until the official signs up', async () => {
      const { barangay } = freeBarangay();
      const email = `resend${++n}@ws.test`;
      const created = await submit(barangay.id, email).expect(201);
      const admin = await bearer(superAdmin());
      const id = created.body.data.id as string;
      const resend = () => t.http().post(`/api/v1/admin/onboarding/${id}/resend-invite`).set(admin);
      const tokenSentTo = () => {
        const mail = [...t.emails]
          .reverse()
          .find((e) => e.to === email && e.text.includes('/invite/'))!;
        return decodeURIComponent(mail.text.match(/\/invite\/(\S+)/)![1]!);
      };

      // Nothing to send before approval.
      await resend().expect(409);
      await t.http().post(`/api/v1/admin/onboarding/${id}/approve`).set(admin).expect(200);
      const first = tokenSentTo();
      const detail = await t.http().get(`/api/v1/admin/onboarding/${id}`).set(admin).expect(200);
      expect(detail.body.data.invite).toMatchObject({ state: 'OPEN' });

      const again = await resend().expect(200);
      expect(again.body.data.emailSent).toBe(true);
      const second = tokenSentTo();
      expect(second).not.toBe(first);
      const workspace = await t
        .http()
        .get(`/api/v1/admin/workspaces/${barangay.id}`)
        .set(admin)
        .expect(200);
      expect(workspace.body.data.onboarding).toMatchObject({
        requestId: id,
        invite: { id: again.body.data.id, state: 'OPEN' },
      });

      // The old link stops working; the new one creates the account.
      const accept = (token: string) =>
        t.http().post('/api/v1/auth/invites/accept').send({
          token,
          firstName: 'Ana',
          lastName: 'Reyes',
          password: 'a strong chair password',
        });
      await accept(first).expect(404);
      await accept(second).expect(200);
      const done = await t.http().get(`/api/v1/admin/onboarding/${id}`).set(admin).expect(200);
      expect(done.body.data.invite).toMatchObject({ state: 'ACCEPTED' });
      await resend().expect(409);
    });

    it('lists the super and municipal administrators to super administrators only', async () => {
      const res = await t
        .http()
        .get('/api/v1/admin/accounts')
        .set(await bearer(superAdmin()))
        .expect(200);
      const roles = (res.body.data as Row[]).map((u) => u.role);
      expect(roles.length).toBeGreaterThan(0);
      expect(roles.every((r) => r === 'SUPER_ADMIN' || r === 'MUNICIPAL_ADMIN')).toBe(true);
      expect(res.body.data[0]).not.toHaveProperty('passwordHash');
      const a = await workspace();
      await t
        .http()
        .get('/api/v1/admin/accounts')
        .set(await a.as('chair'))
        .expect(403);
    });

    it('rejection frees the barangay and tells the requester why', async () => {
      const { barangay } = freeBarangay();
      const email = `rej${++n}@ws.test`;
      const created = await submit(barangay.id, email).expect(201);
      const admin = await bearer(superAdmin());
      await t
        .http()
        .post(`/api/v1/admin/onboarding/${created.body.data.id}/reject`)
        .set(admin)
        .send({ reason: 'The proof is unreadable.' })
        .expect(204);
      expect(barangay.workspaceStatus).toBeNull();
      await vi.waitFor(() =>
        expect(
          t.emails.some((e) => e.to === email && e.text.includes('The proof is unreadable.')),
        ).toBe(true),
      );
    });

    it('limits municipal admins to their own municipality', async () => {
      const { barangay } = freeBarangay();
      const created = await submit(barangay.id, `m${++n}@ws.test`).expect(201);
      const elsewhere = seedWorkspace(t.db).municipality as Row;
      const municipal = seedUser(t.db, {
        email: `muni${n}@esk.test`,
        role: 'MUNICIPAL_ADMIN',
        municipalityId: elsewhere.id,
      }) as Row;
      const auth = await bearer(municipal);
      const res = await t
        .http()
        .post(`/api/v1/admin/onboarding/${created.body.data.id}/approve`)
        .set(auth)
        .expect(403);
      expect(res.body.message).toBe(MESSAGES.onboarding.otherMunicipality);
      const list = await t.http().get('/api/v1/admin/onboarding').set(auth).expect(200);
      expect(list.body.data.some((r: Row) => r.id === created.body.data.id)).toBe(false);
    });

    it('is not open to workspace accounts', async () => {
      const ws = await workspace();
      await t
        .http()
        .get('/api/v1/admin/onboarding')
        .set(await ws.as('chair'))
        .expect(403);
    });
  });

  describe('settings and seals', () => {
    it('lets the Chairperson and the workspace admin edit settings; only officers edit money settings', async () => {
      const ws = await workspace();
      const ok = await t
        .http()
        .patch('/api/v1/workspace/settings')
        .set(await ws.as('admin'))
        .send({ areaLabel: 'Purok' })
        .expect(200);
      expect(ok.body.data.settings.areaLabel).toBe('Purok');

      await t
        .http()
        .patch('/api/v1/workspace/settings/budget')
        .set(await ws.as('admin'))
        .send({ skFundAmount: 250000 })
        .expect(403);
      const money = await t
        .http()
        .patch('/api/v1/workspace/settings/budget')
        .set(await ws.as('treasurer'))
        .send({ skFundAmount: '250000.5' })
        .expect(200);
      expect(money.body.data.settings.skFundAmount).toBe('250000.50');

      // The workspace administrator sees no money settings, even in a reply.
      const asAdmin = await t
        .http()
        .get('/api/v1/workspace/settings')
        .set(await ws.as('admin'))
        .expect(200);
      expect(asAdmin.body.data.settings).not.toHaveProperty('skFundAmount');
      expect(asAdmin.body.data.settings).not.toHaveProperty('psLimitPercent');
      expect(asAdmin.body.data.settings.fiscalYear).toEqual(expect.any(Number));
      expect(ok.body.data.settings).not.toHaveProperty('capitalOutlayMinimum');
      const asKagawad = await t
        .http()
        .get('/api/v1/workspace/settings')
        .set(await ws.as('kagawad'))
        .expect(200);
      expect(asKagawad.body.data.settings.skFundAmount).toBe('250000.50');
      await t
        .http()
        .patch('/api/v1/workspace/settings')
        .set(await ws.as('secretary'))
        .send({ areaLabel: 'Sitio' })
        .expect(403);
    });

    it('refuses number formats without a running number', async () => {
      const ws = await workspace();
      const res = await t
        .http()
        .patch('/api/v1/workspace/settings')
        .set(await ws.as('chair'))
        .send({ resolutionNumberFormat: 'SK-RES-{YYYY}' })
        .expect(400);
      expect(res.body.errors[0].message).toBe(MESSAGES.workspace.numberFormat);
    });

    it('uploads a seal, serves it publicly, and checks type and size', async () => {
      const ws = await workspace();
      const auth = await ws.as('chair');
      const res = await t
        .http()
        .put('/api/v1/workspace/seals/sk')
        .set(auth)
        .attach('file', PNG, 'sk.png')
        .expect(200);
      const file = await t.http().get(res.body.data.url).expect(200);
      expect(file.headers['content-type']).toBe('image/png');
      expect(Buffer.from(file.body as Buffer).equals(PNG)).toBe(true);

      // Replacing it removes the old image.
      const again = await t
        .http()
        .put('/api/v1/workspace/seals/sk')
        .set(auth)
        .attach('file', PNG, 'sk2.png')
        .expect(200);
      await t.http().get(res.body.data.url).expect(404);
      await t.http().get(again.body.data.url).expect(200);

      await t
        .http()
        .put('/api/v1/workspace/seals/sk')
        .set(auth)
        .attach('file', PDF, 'sk.pdf')
        .expect(400);
      const big = Buffer.concat([PNG, Buffer.alloc(600 * 1024)]);
      const tooBig = await t
        .http()
        .put('/api/v1/workspace/seals/sk')
        .set(auth)
        .attach('file', big, 'big.png')
        .expect(413);
      expect(tooBig.body.message).toBe(MESSAGES.files.tooLarge('512 KB'));
      await t
        .http()
        .put('/api/v1/workspace/seals/flag')
        .set(auth)
        .attach('file', PNG, 'x.png')
        .expect(404);
      await t
        .http()
        .put('/api/v1/workspace/seals/sk')
        .set(await ws.as('secretary'))
        .attach('file', PNG, 'x.png')
        .expect(403);
    });

    it('never serves private files on the public route', async () => {
      const ws = await workspace();
      const secret = t.db.seed('storedFile', {
        barangayId: ws.barangay.id,
        purpose: 'onboarding-proof',
        fileName: 'proof.pdf',
        mimeType: 'application/pdf',
        sizeBytes: PDF.length,
        sha256: 'x',
        visibility: 'PRIVATE',
        bytes: new Uint8Array(PDF),
      });
      await t.http().get(`/api/v1/files/${secret.id}`).expect(404);
    });
  });

  describe('lists', () => {
    it('adds, refuses duplicates, renames everywhere and refuses to remove items in use', async () => {
      const ws = await workspace();
      const auth = await ws.as('chair');
      const added = await t
        .http()
        .post('/api/v1/workspace/lists/sitio')
        .set(auth)
        .send({ label: 'Ibaba' })
        .expect(201);
      const dup = await t
        .http()
        .post('/api/v1/workspace/lists/sitio')
        .set(auth)
        .send({ label: ' ibaba ' })
        .expect(409);
      expect(dup.body.message).toBe(MESSAGES.lists.duplicate);

      const youth = t.db.seed('youthProfile', {
        barangayId: ws.barangay.id,
        firstName: 'A',
        lastName: 'B',
        sitioPurok: 'Ibaba',
        youthClassification: 'In-school youth',
      });
      await t
        .http()
        .patch(`/api/v1/workspace/list-items/${added.body.data.id}`)
        .set(auth)
        .send({ label: 'Ibaba Proper' })
        .expect(200);
      expect(youth.sitioPurok).toBe('Ibaba Proper');

      const removal = await t
        .http()
        .delete(`/api/v1/workspace/list-items/${added.body.data.id}`)
        .set(auth)
        .expect(409);
      expect(removal.body.message).toBe(MESSAGES.lists.inUse(1));
      const hidden = await t
        .http()
        .patch(`/api/v1/workspace/list-items/${added.body.data.id}`)
        .set(auth)
        .send({ isHidden: true })
        .expect(200);
      expect(hidden.body.data.isHidden).toBe(true);
    });

    it('keeps built-in items and checks the new order', async () => {
      const ws = await workspace();
      const auth = await ws.as('admin');
      const locked = t.db.seed('listItem', {
        barangayId: ws.barangay.id,
        listKey: 'EVENT_TYPE',
        label: 'KK Assembly',
        isLocked: true,
      });
      const other = t.db.seed('listItem', {
        barangayId: ws.barangay.id,
        listKey: 'EVENT_TYPE',
        label: 'Meeting',
        sortOrder: 1,
      });
      const refused = await t
        .http()
        .delete(`/api/v1/workspace/list-items/${locked.id}`)
        .set(auth)
        .expect(409);
      expect(refused.body.message).toBe(MESSAGES.lists.locked);
      await t
        .http()
        .put('/api/v1/workspace/lists/event-type/order')
        .set(auth)
        .send({ ids: [other.id] })
        .expect(400);
      const ordered = await t
        .http()
        .put('/api/v1/workspace/lists/event-type/order')
        .set(auth)
        .send({ ids: [other.id, locked.id] })
        .expect(200);
      expect(ordered.body.data.map((i: Row) => i.label)).toEqual(['Meeting', 'KK Assembly']);
      await t.http().get('/api/v1/workspace/lists/not-a-list').set(auth).expect(404);
      await t
        .http()
        .post('/api/v1/workspace/lists/sitio')
        .set(await ws.as('kagawad'))
        .send({ label: 'X' })
        .expect(403);
    });
  });

  describe('accounts and invites', () => {
    it('invites one SK Secretary at a time, in bulk row by row, and cancels invites', async () => {
      const ws = await workspace();
      const auth = await ws.as('chair');
      ws.users.secretary.isActive = false;
      const first = await t
        .http()
        .post('/api/v1/workspace/invites')
        .set(auth)
        .send({ email: `sec${++n}@ws.test`, role: 'SK_SECRETARY' })
        .expect(201);
      expect(first.body.data.emailSent).toBe(true);
      const second = await t
        .http()
        .post('/api/v1/workspace/invites')
        .set(auth)
        .send({ email: `sec2${n}@ws.test`, role: 'SK_SECRETARY' })
        .expect(409);
      expect(second.body.message).toBe(MESSAGES.users.seatTaken('SK Secretary'));

      const bulk = await t
        .http()
        .post('/api/v1/workspace/invites/bulk')
        .set(auth)
        .send({
          invites: [
            { email: `k1${n}@ws.test`, role: 'SK_KAGAWAD' },
            { email: `k1${n}@ws.test`, role: 'SK_KAGAWAD' },
            { email: ws.users.kagawad.email, role: 'SK_KAGAWAD' },
          ],
        })
        .expect(201);
      expect(bulk.body.data.map((r: { ok: boolean }) => r.ok)).toEqual([true, false, false]);
      expect(bulk.body.data[1].message).toBe(MESSAGES.users.bulkDuplicate);
      expect(bulk.body.data[2].message).toBe(MESSAGES.auth.emailTaken);

      const open = await t.http().get('/api/v1/workspace/invites').set(auth).expect(200);
      expect(open.body.data).toHaveLength(2);
      await t
        .http()
        .delete(`/api/v1/workspace/invites/${first.body.data.id}`)
        .set(auth)
        .expect(204);
      await t
        .http()
        .delete(`/api/v1/workspace/invites/${first.body.data.id}`)
        .set(auth)
        .expect(409);
    });

    it("deactivates an account at once, but never your own or the Chairperson's", async () => {
      const ws = await workspace();
      const secretaryAuth = await ws.as('secretary');
      await t.http().get('/api/v1/auth/me').set(secretaryAuth).expect(200);
      await t
        .http()
        .post(`/api/v1/workspace/users/${ws.users.secretary.id}/deactivate`)
        .set(await ws.as('chair'))
        .expect(200);
      const refused = await t.http().get('/api/v1/auth/me').set(secretaryAuth).expect(401);
      expect(refused.body.message).toBe(MESSAGES.auth.deactivated);

      const self = await t
        .http()
        .post(`/api/v1/workspace/users/${ws.users.admin.id}/deactivate`)
        .set(await ws.as('admin'))
        .expect(403);
      expect(self.body.message).toBe(MESSAGES.users.self);
      const chair = await t
        .http()
        .post(`/api/v1/workspace/users/${ws.users.chair.id}/deactivate`)
        .set(await ws.as('admin'))
        .expect(403);
      expect(chair.body.message).toBe(MESSAGES.users.chairpersonProtected);
    });

    it('refuses a second active SK Treasurer when reactivating', async () => {
      const ws = await workspace();
      const extra = seedUser(t.db, {
        email: `t2${++n}@ws.test`,
        role: 'SK_TREASURER',
        barangayId: ws.barangay.id,
        isActive: false,
      }) as Row;
      const res = await t
        .http()
        .post(`/api/v1/workspace/users/${extra.id}/activate`)
        .set(await ws.as('chair'))
        .expect(409);
      expect(res.body.message).toBe(MESSAGES.users.seatTaken('SK Treasurer'));
    });

    it('archives with a reason, lists it in the Archive, and restores it deactivated', async () => {
      const ws = await workspace();
      const auth = await ws.as('admin');
      const id = ws.users.kagawad.id;
      await t
        .http()
        .post(`/api/v1/workspace/users/${id}/archive`)
        .set(auth)
        .send({ reason: 'no' })
        .expect(400);
      await t
        .http()
        .post(`/api/v1/workspace/users/${id}/archive`)
        .set(auth)
        .send({ reason: 'Moved away' })
        .expect(200);
      const archive = await t.http().get('/api/v1/workspace/archive').set(auth).expect(200);
      expect(archive.body.data.users).toEqual([
        expect.objectContaining({ id, archiveReason: 'Moved away', archivedByName: 'Demo User' }),
      ]);
      const listed = await t.http().get('/api/v1/workspace/users').set(auth).expect(200);
      expect(listed.body.data.some((u: Row) => u.id === id)).toBe(false);
      expect(listed.body.data[0]).not.toHaveProperty('passwordHash');
      const restored = await t
        .http()
        .post(`/api/v1/workspace/users/${id}/restore`)
        .set(auth)
        .expect(200);
      expect(restored.body.data).toMatchObject({ archivedAt: null, isActive: false });
    });

    it('sends a password reset code to the account', async () => {
      const ws = await workspace();
      await t
        .http()
        .post(`/api/v1/workspace/users/${ws.users.treasurer.id}/password-reset`)
        .set(await ws.as('chair'))
        .expect(202);
      expect(lastCode(t.emails, ws.users.treasurer.email as string)).toMatch(/^\d{6}$/);
    });

    it('keeps other barangays out of reach', async () => {
      const a = await workspace();
      const b = await workspace();
      await t
        .http()
        .get(`/api/v1/workspace/users/${b.users.secretary.id}`)
        .set(await a.as('chair'))
        .expect(404);
      await t
        .http()
        .post(`/api/v1/workspace/users/${b.users.secretary.id}/deactivate`)
        .set(await a.as('chair'))
        .expect(404);
    });

    it('lets people update their own name and contact, not their role', async () => {
      const ws = await workspace();
      const res = await t
        .http()
        .patch('/api/v1/auth/me')
        .set(await ws.as('kagawad'))
        .send({ contactNumber: '0917 123 4567', role: 'SK_CHAIRPERSON' })
        .expect(200);
      expect(res.body.data).toMatchObject({ contactNumber: '09171234567', role: 'SK_KAGAWAD' });
    });
  });

  describe('council', () => {
    const today = manilaDate();
    const plusYears = (date: string, years: number) =>
      `${Number(date.slice(0, 4)) + years}${date.slice(4)}`;
    const nextYear = plusYears(today, 1);

    it('appoints a KK member as SK Secretary and ends the appointment', async () => {
      const ws = await workspace();
      const auth = await ws.as('chair');
      ws.users.secretary.isActive = false;
      const term = await t
        .http()
        .post('/api/v1/workspace/council/terms')
        .set(auth)
        .send({ label: 'Current', startsOn: '2023-11-20', endsOn: nextYear, status: 'ACTIVE' })
        .expect(201);
      const member = seedUser(t.db, {
        email: `kk${++n}@ws.test`,
        role: 'KK_MEMBER',
        barangayId: ws.barangay.id,
      }) as Row;

      const seat = await t
        .http()
        .post(`/api/v1/workspace/council/terms/${term.body.data.id}/officials`)
        .set(auth)
        .send({
          position: 'SECRETARY',
          kind: 'APPOINTED',
          firstName: 'Ana',
          lastName: 'Cruz',
          userId: member.id,
        })
        .expect(201);
      expect(member.role).toBe('SK_SECRETARY');

      const taken = await t
        .http()
        .post(`/api/v1/workspace/council/terms/${term.body.data.id}/officials`)
        .set(auth)
        .send({ position: 'SECRETARY', kind: 'APPOINTED', firstName: 'B', lastName: 'C' })
        .expect(409);
      expect(taken.body.message).toBe(MESSAGES.council.seatTaken('SK Secretary'));

      await t
        .http()
        .post(`/api/v1/workspace/council/officials/${seat.body.data.official.id}/end`)
        .set(auth)
        .send({ endedOn: today, reason: 'Appointment ended', account: 'make-member' })
        .expect(204);
      expect(member).toMatchObject({ role: 'KK_MEMBER', isActive: true });
    });

    it('hands over to the incoming council: outgoing accounts off, re-elected kept, new ones invited', async () => {
      const ws = await workspace();
      const auth = await ws.as('admin');
      const current = await t
        .http()
        .post('/api/v1/workspace/council/terms')
        .set(auth)
        .send({ label: 'Old', startsOn: '2023-11-20', endsOn: nextYear, status: 'ACTIVE' })
        .expect(201);
      const add = (termId: string, body: Record<string, unknown>) =>
        t
          .http()
          .post(`/api/v1/workspace/council/terms/${termId}/officials`)
          .set(auth)
          .send({ kind: 'ELECTED', firstName: 'X', lastName: 'Y', ...body });
      await add(current.body.data.id, {
        position: 'CHAIRPERSON',
        userId: ws.users.chair.id,
      }).expect(201);
      await add(current.body.data.id, { position: 'KAGAWAD', userId: ws.users.kagawad.id }).expect(
        201,
      );

      const early = await t
        .http()
        .post('/api/v1/workspace/council/terms')
        .set(auth)
        .send({ label: 'Early', startsOn: '2023-01-01', endsOn: nextYear, status: 'INCOMING' })
        .expect(400);
      expect(early.body.message).toBe(MESSAGES.council.startsBeforeActive);
      const incoming = await t
        .http()
        .post('/api/v1/workspace/council/terms')
        .set(auth)
        .send({ label: 'New', startsOn: today, endsOn: plusYears(today, 3), status: 'INCOMING' })
        .expect(201);
      // The outgoing Kagawad was elected Chairperson.
      await add(incoming.body.data.id, {
        position: 'CHAIRPERSON',
        userId: ws.users.kagawad.id,
      }).expect(201);
      const newEmail = `newkag${++n}@ws.test`;
      await add(incoming.body.data.id, { position: 'KAGAWAD', email: newEmail }).expect(201);
      // Invites for an incoming term go out at the handover.
      await add(incoming.body.data.id, {
        position: 'KAGAWAD',
        email: `x${n}@ws.test`,
        sendInvite: true,
      }).expect(400);

      const res = await t
        .http()
        .post(`/api/v1/workspace/council/terms/${incoming.body.data.id}/start`)
        .set(auth)
        .expect(200);
      expect(res.body.data).toMatchObject({
        deactivated: 1,
        linked: 1,
        invited: 1,
        emailsSent: 1,
        skipped: [],
      });
      expect(ws.users.chair.isActive).toBe(false);
      expect(ws.users.kagawad).toMatchObject({ isActive: true, role: 'SK_CHAIRPERSON' });
      expect(t.emails.at(-1)!.to).toBe(newEmail);

      const terms = await t.http().get('/api/v1/workspace/council/terms').set(auth).expect(200);
      expect(terms.body.data.map((term: Row) => term.status)).toEqual(['ACTIVE', 'PAST']);
      expect(terms.body.data[1].officials.every((o: Row) => o.endedOn === today)).toBe(true);
    });

    it('does not start a term before its first day', async () => {
      const ws = await workspace();
      const auth = await ws.as('chair');
      const incoming = await t
        .http()
        .post('/api/v1/workspace/council/terms')
        .set(auth)
        .send({
          label: 'Later',
          startsOn: nextYear,
          endsOn: plusYears(today, 4),
          status: 'INCOMING',
        })
        .expect(201);
      const res = await t
        .http()
        .post(`/api/v1/workspace/council/terms/${incoming.body.data.id}/start`)
        .set(auth)
        .expect(409);
      expect(res.body.message).toBe(MESSAGES.council.tooEarly(nextYear));
    });
  });

  describe('committees', () => {
    it('needs a Kagawad as head, refuses duplicate names, archives and restores', async () => {
      const ws = await workspace();
      const auth = await ws.as('chair');
      const notKagawad = await t
        .http()
        .post('/api/v1/workspace/committees')
        .set(auth)
        .send({ name: 'Education', headUserId: ws.users.secretary.id })
        .expect(400);
      expect(notKagawad.body.message).toBe(MESSAGES.committees.headNotKagawad);
      const created = await t
        .http()
        .post('/api/v1/workspace/committees')
        .set(auth)
        .send({ name: 'Education', headUserId: ws.users.kagawad.id })
        .expect(201);
      expect(created.body.data.head).toMatchObject({ id: ws.users.kagawad.id });
      await t
        .http()
        .post('/api/v1/workspace/committees')
        .set(auth)
        .send({ name: 'education' })
        .expect(409);

      await t
        .http()
        .post(`/api/v1/workspace/committees/${created.body.data.id}/archive`)
        .set(auth)
        .send({ reason: 'Merged with Health' })
        .expect(200);
      expect((await t.http().get('/api/v1/workspace/committees').set(auth)).body.data).toEqual([]);
      const archive = await t.http().get('/api/v1/workspace/archive').set(auth);
      expect(archive.body.data.committees).toHaveLength(1);
      await t
        .http()
        .post(`/api/v1/workspace/committees/${created.body.data.id}/restore`)
        .set(auth)
        .expect(200);
      await t
        .http()
        .post('/api/v1/workspace/committees')
        .set(await ws.as('treasurer'))
        .send({ name: 'Sports' })
        .expect(403);
    });
  });

  describe('setup wizard', () => {
    it('lists what is missing and finishes once the required steps are done', async () => {
      const ws = await workspace();
      const auth = await ws.as('chair');
      const status = await t.http().get('/api/v1/workspace/setup').set(auth).expect(200);
      expect(status.body.data.canComplete).toBe(false);
      const refused = await t.http().post('/api/v1/workspace/setup/complete').set(auth).expect(409);
      expect(refused.body.message).toContain(MESSAGES.workspace.setupIncomplete);
      expect(refused.body.errors.map((e: { path: string }) => e.path)).toEqual([
        'seal-barangay',
        'seal-sk',
        'seal-municipality',
        'council',
        'sitios',
      ]);

      for (const kind of ['barangay', 'sk', 'municipality']) {
        await t
          .http()
          .put(`/api/v1/workspace/seals/${kind}`)
          .set(auth)
          .attach('file', PNG, `${kind}.png`)
          .expect(200);
      }
      const term = await t
        .http()
        .post('/api/v1/workspace/council/terms')
        .set(auth)
        .send({ label: 'Now', startsOn: '2023-11-20', endsOn: '2099-01-01', status: 'ACTIVE' })
        .expect(201);
      await t
        .http()
        .post(`/api/v1/workspace/council/terms/${term.body.data.id}/officials`)
        .set(auth)
        .send({
          position: 'CHAIRPERSON',
          kind: 'ELECTED',
          firstName: 'M',
          lastName: 'S',
          userId: ws.users.chair.id,
        })
        .expect(201);
      await t
        .http()
        .post('/api/v1/workspace/lists/sitio')
        .set(auth)
        .send({ label: 'Ilaya' })
        .expect(201);

      const done = await t.http().post('/api/v1/workspace/setup/complete').set(auth).expect(200);
      expect(done.body.data.completedAt).toEqual(expect.any(String));
      await t.http().post('/api/v1/workspace/setup/complete').set(auth).expect(409);
    });
  });

  describe('Audit Logs and admin', () => {
    it('shows each barangay only its own Audit Logs, with who did it', async () => {
      const a = await workspace();
      const b = await workspace();
      await t
        .http()
        .patch('/api/v1/workspace/settings')
        .set(await a.as('chair'))
        .send({ areaLabel: 'Purok' })
        .expect(200);
      await t
        .http()
        .patch('/api/v1/workspace/settings')
        .set(await b.as('chair'))
        .send({ areaLabel: 'Purok' })
        .expect(200);
      const logs = await t
        .http()
        .get('/api/v1/workspace/audit-logs?action=settings')
        .set(await a.as('admin'))
        .expect(200);
      expect(logs.body.meta.total).toBe(1);
      expect(logs.body.data[0]).toMatchObject({
        action: 'settings.updated',
        barangayId: a.barangay.id,
        before: { areaLabel: 'Sitio' },
        after: { areaLabel: 'Purok' },
        actor: { id: a.users.chair.id },
        barangay: { id: a.barangay.id, name: a.barangay.name },
      });
      await t
        .http()
        .get('/api/v1/workspace/audit-logs')
        .set(await a.as('secretary'))
        .expect(403);
      await t
        .http()
        .get('/api/v1/admin/audit-logs')
        .set(await a.as('chair'))
        .expect(403);
      const all = await t
        .http()
        .get(`/api/v1/admin/audit-logs?barangayId=${b.barangay.id}`)
        .set(await bearer(superAdmin()))
        .expect(200);
      expect(all.body.data.length).toBeGreaterThan(0);
      expect(all.body.data.every((l: Row) => l.barangayId === b.barangay.id)).toBe(true);
    });

    it('suspends a workspace (its accounts are refused) and reactivates it', async () => {
      const ws = await workspace();
      const admin = await bearer(superAdmin());
      const chair = await ws.as('chair');
      await t
        .http()
        .post(`/api/v1/admin/workspaces/${ws.barangay.id}/suspend`)
        .set(admin)
        .send({ reason: 'Requested by the LYDO' })
        .expect(200);
      const refused = await t.http().get('/api/v1/workspace/settings').set(chair).expect(403);
      expect(refused.body.message).toBe(MESSAGES.auth.workspaceNotActive);
      await t
        .http()
        .post(`/api/v1/admin/workspaces/${ws.barangay.id}/reactivate`)
        .set(admin)
        .send({ reason: 'Issue settled' })
        .expect(200);
      await t.http().get('/api/v1/workspace/settings').set(chair).expect(200);
      await t
        .http()
        .post(`/api/v1/admin/workspaces/${ws.barangay.id}/suspend`)
        .set(chair)
        .send({ reason: 'not allowed' })
        .expect(403);
    });

    it('refuses /workspace routes for system accounts', async () => {
      const res = await t
        .http()
        .get('/api/v1/workspace/settings')
        .set(await bearer(superAdmin()))
        .expect(403);
      expect(res.body.message).toBe(MESSAGES.common.forbidden);
    });
  });
});
