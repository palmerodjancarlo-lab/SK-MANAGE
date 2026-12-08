import { MESSAGES } from '@esk/validation';
import {
  createTestApp,
  lastCode,
  PASSWORD,
  refreshCookie,
  seedUser,
  seedWorkspace,
  type TestApp,
} from './support/test-app.js';

describe('Auth', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(() => t.close());

  /** A fresh workspace account, so tests do not share lockouts or sessions. */
  let n = 0;
  function account(role = 'SK_SECRETARY', status: 'ACTIVE' | 'SUSPENDED' = 'ACTIVE') {
    const { barangay } = seedWorkspace(t.db, status);
    const email = `user${++n}@tawiran.test`;
    const user = seedUser(t.db, { email, role, barangayId: barangay.id });
    return { email, user, barangay };
  }

  async function signIn(email: string, password = PASSWORD) {
    const res = await t.http().post('/api/v1/auth/login').send({ email, password });
    return { res, token: res.body.data?.accessToken as string, cookie: refreshCookie(res) };
  }

  describe('POST /auth/login', () => {
    it('signs in, returns an access token and sets an httpOnly refresh cookie', async () => {
      const { email } = account();
      const { res, token, cookie } = await signIn(email.toUpperCase());

      expect(res.status).toBe(200);
      expect(token).toEqual(expect.any(String));
      expect(cookie).toEqual(expect.any(String));
      const header = (res.headers['set-cookie'] as unknown as string[]).find((c) =>
        c.startsWith('esk_refresh='),
      );
      expect(header).toMatch(/HttpOnly/);
      expect(header).toMatch(/Path=\/api\/v1\/auth/);
      expect(header).toMatch(/SameSite=Lax/);
      expect(res.body.data.user).toMatchObject({
        email,
        role: 'SK_SECRETARY',
        emailVerified: true,
      });
      expect(res.body.data.user).not.toHaveProperty('passwordHash');
      expect(res.body.data.user.barangay).toMatchObject({
        name: 'Tawiran',
        workspaceStatus: 'ACTIVE',
      });
    });

    it('gives the same answer for an unknown email and a wrong password', async () => {
      const { email } = account();
      const unknown = await signIn('nobody@tawiran.test');
      const wrong = await signIn(email, 'not the password');
      expect(unknown.res.status).toBe(401);
      expect(wrong.res.status).toBe(401);
      expect(unknown.res.body.message).toBe(MESSAGES.auth.signInFailed);
      expect(wrong.res.body.message).toBe(MESSAGES.auth.signInFailed);
    });

    it('locks the account for 15 minutes after 5 wrong passwords, even for the right one', async () => {
      const { email, user } = account();
      for (let i = 0; i < 4; i++)
        expect((await signIn(email, 'wrong password!')).res.status).toBe(401);
      const fifth = await signIn(email, 'wrong password!');
      expect(fifth.res.body.message).toBe(MESSAGES.auth.locked(15));

      const right = await signIn(email);
      expect(right.res.status).toBe(401);
      expect(right.res.body.message).toBe(MESSAGES.auth.locked(15));
      expect(
        t.db.table('auditLog').some((l) => l.action === 'user.locked' && l.entityId === user.id),
      ).toBe(true);
    });

    it('refuses deactivated accounts and suspended workspaces after the password is right', async () => {
      const inactive = account();
      inactive.user.isActive = false;
      expect((await signIn(inactive.email)).res.body).toEqual({
        statusCode: 403,
        message: MESSAGES.auth.deactivated,
      });

      const suspended = account('SK_CHAIRPERSON', 'SUSPENDED');
      expect((await signIn(suspended.email)).res.body.message).toBe(
        MESSAGES.auth.workspaceNotActive,
      );
    });

    it('validates the body with the shared schema', async () => {
      const res = await t
        .http()
        .post('/api/v1/auth/login')
        .send({ email: 'not-an-email' })
        .expect(400);
      expect(res.body.message).toBe(MESSAGES.common.validationFailed);
      expect(res.body.errors.map((e: { path: string }) => e.path)).toEqual(['email', 'password']);
    });

    it('limits sign-in attempts per IP', async () => {
      const http = t.http('203.0.113.9');
      const codes: number[] = [];
      for (let i = 0; i < 11; i++) {
        codes.push(
          (await http.post('/api/v1/auth/login').send({ email: 'x@y.test', password: 'p' })).status,
        );
      }
      expect(codes.slice(0, 10).every((c) => c === 401)).toBe(true);
      expect(codes[10]).toBe(429);
    });
  });

  describe('sessions', () => {
    it('GET /auth/me needs a valid access token', async () => {
      const { email } = account();
      const { token } = await signIn(email);
      await t.http().get('/api/v1/auth/me').expect(401);
      await t.http().get('/api/v1/auth/me').set('Authorization', 'Bearer nonsense').expect(401);
      const me = await t
        .http()
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(me.body.data.email).toBe(email);
    });

    it('refuses a valid token once the account is deactivated', async () => {
      const { email, user } = account();
      const { token } = await signIn(email);
      user.isActive = false;
      const res = await t
        .http()
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(401);
      expect(res.body.message).toBe(MESSAGES.auth.deactivated);
    });

    it('rotates the refresh token on every use', async () => {
      const { email } = account();
      const first = await signIn(email);
      const res = await t
        .http()
        .post('/api/v1/auth/refresh')
        .set('Cookie', `esk_refresh=${first.cookie}`)
        .expect(200);
      const second = refreshCookie(res);
      expect(second).toBeDefined();
      expect(second).not.toBe(first.cookie);
      expect(res.body.data.accessToken).toEqual(expect.any(String));
    });

    it('revokes the whole sign-in when a replaced refresh token comes back', async () => {
      const { email, user } = account();
      const first = await signIn(email);
      const res = await t
        .http()
        .post('/api/v1/auth/refresh')
        .set('Cookie', `esk_refresh=${first.cookie}`);
      const second = refreshCookie(res)!;

      // Within the grace window it is the same browser (a second tab, or a page left
      // before the new cookie arrived): it gets another token, nothing is revoked.
      const again = await t
        .http()
        .post('/api/v1/auth/refresh')
        .set('Cookie', `esk_refresh=${first.cookie}`)
        .expect(200);
      expect(again.body.data.accessToken).toEqual(expect.any(String));
      expect(refreshCookie(again)).not.toBe(second);
      expect(
        t.db.table('refreshToken').filter((r) => r.userId === user.id && r.revokedAt).length,
      ).toBe(0);

      // Later, it means the token was copied.
      for (const row of t.db.table('refreshToken')) {
        if (row.userId === user.id && row.replacedAt)
          row.replacedAt = new Date(Date.now() - 60_000);
      }
      await t
        .http()
        .post('/api/v1/auth/refresh')
        .set('Cookie', `esk_refresh=${first.cookie}`)
        .expect(401);
      await t
        .http()
        .post('/api/v1/auth/refresh')
        .set('Cookie', `esk_refresh=${second}`)
        .expect(401);
      expect(
        t.db
          .table('auditLog')
          .some((l) => l.action === 'session.reuse_detected' && l.entityId === user.id),
      ).toBe(true);
    });

    it('logout ends the session and clears the cookie', async () => {
      const { email } = account();
      const { cookie } = await signIn(email);
      const out = await t
        .http()
        .post('/api/v1/auth/logout')
        .set('Cookie', `esk_refresh=${cookie}`)
        .expect(204);
      expect(String(out.headers['set-cookie'])).toMatch(/esk_refresh=;/);
      await t
        .http()
        .post('/api/v1/auth/refresh')
        .set('Cookie', `esk_refresh=${cookie}`)
        .expect(401);
    });

    it('refuses access tokens issued before a password change', async () => {
      const { user } = account();
      const old = await t.jwt.signAsync({
        sub: user.id,
        role: user.role,
        iat: Math.floor(Date.now() / 1000) - 60,
      });
      user.passwordChangedAt = new Date();
      const res = await t
        .http()
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${old}`)
        .expect(401);
      expect(res.body.message).toBe(MESSAGES.auth.passwordChanged);
    });
  });

  describe('password reset', () => {
    it('answers the same for unknown emails and sends nothing', async () => {
      const before = t.emails.length;
      const res = await t
        .http()
        .post('/api/v1/auth/password/forgot')
        .send({ email: 'ghost@tawiran.test' })
        .expect(202);
      expect(res.body.message).toBe(MESSAGES.auth.codeSent);
      expect(t.emails.length).toBe(before);
    });

    it('resets with the emailed code and signs out every browser', async () => {
      const { email } = account();
      const { cookie } = await signIn(email);
      await t.http().post('/api/v1/auth/password/forgot').send({ email }).expect(202);
      const code = lastCode(t.emails, email);

      await t
        .http()
        .post('/api/v1/auth/password/reset')
        .send({ email, code, newPassword: 'a brand new passphrase' })
        .expect(204);

      expect((await signIn(email)).res.status).toBe(401);
      expect((await signIn(email, 'a brand new passphrase')).res.status).toBe(200);
      await t
        .http()
        .post('/api/v1/auth/refresh')
        .set('Cookie', `esk_refresh=${cookie}`)
        .expect(401);
      // The code works once.
      const again = await t
        .http()
        .post('/api/v1/auth/password/reset')
        .send({ email, code, newPassword: 'another new passphrase' })
        .expect(400);
      expect(again.body.message).toBe(MESSAGES.auth.codeWrong);
    });

    it('allows 5 wrong codes, then a new code is needed', async () => {
      const { email } = account();
      await t.http().post('/api/v1/auth/password/forgot').send({ email });
      const code = lastCode(t.emails, email);
      const wrong = code === '000000' ? '111111' : '000000';
      const http = t.http();
      const messages: string[] = [];
      for (let i = 0; i < 5; i++) {
        const res = await http
          .post('/api/v1/auth/password/reset')
          .send({ email, code: wrong, newPassword: 'whatever it is now' });
        messages.push(res.body.message);
      }
      expect(messages.slice(0, 4).every((m) => m === MESSAGES.auth.codeWrong)).toBe(true);
      expect(messages[4]).toBe(MESSAGES.auth.codeTooManyTries);
      const right = await t
        .http()
        .post('/api/v1/auth/password/reset')
        .send({ email, code, newPassword: 'whatever it is now' });
      expect(right.status).toBe(400);
    });

    it('does not send a second code within a minute', async () => {
      const { email } = account();
      await t.http().post('/api/v1/auth/password/forgot').send({ email });
      const count = t.emails.filter((e) => e.to === email).length;
      await t.http().post('/api/v1/auth/password/forgot').send({ email }).expect(202);
      expect(t.emails.filter((e) => e.to === email).length).toBe(count);
    });
  });

  describe('signed-in account changes', () => {
    it('changes the password: this browser continues, others are signed out', async () => {
      const { email } = account();
      const other = await signIn(email);
      const mine = await signIn(email);
      const res = await t
        .http()
        .post('/api/v1/auth/password/change')
        .set('Authorization', `Bearer ${mine.token}`)
        .send({ currentPassword: PASSWORD, newPassword: 'my changed passphrase' })
        .expect(200);

      await t
        .http()
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${res.body.data.accessToken}`)
        .expect(200);
      await t
        .http()
        .post('/api/v1/auth/refresh')
        .set('Cookie', `esk_refresh=${other.cookie}`)
        .expect(401);
      await t
        .http()
        .post('/api/v1/auth/refresh')
        .set('Cookie', `esk_refresh=${refreshCookie(res)}`)
        .expect(200);
    });

    it('refuses a wrong current password', async () => {
      const { email } = account();
      const { token } = await signIn(email);
      const res = await t
        .http()
        .post('/api/v1/auth/password/change')
        .set('Authorization', `Bearer ${token}`)
        .send({ currentPassword: 'not my password', newPassword: 'my changed passphrase' })
        .expect(400);
      expect(res.body.message).toBe(MESSAGES.auth.currentPasswordWrong);
    });

    it('changes the email with a code sent to the new address and warns the old one', async () => {
      const { email } = account();
      const { token } = await signIn(email);
      const auth = { Authorization: `Bearer ${token}` };
      const newEmail = `new${n}@tawiran.test`;

      const started = await t
        .http()
        .post('/api/v1/auth/email/change')
        .set(auth)
        .send({ newEmail, password: PASSWORD })
        .expect(202);
      expect(started.body.data.pendingEmail).toBe(newEmail);
      expect(t.emails.some((e) => e.to === email && e.text.includes(newEmail))).toBe(true);

      const done = await t
        .http()
        .post('/api/v1/auth/email/change/confirm')
        .set(auth)
        .send({ code: lastCode(t.emails, newEmail) })
        .expect(200);
      expect(done.body.data).toMatchObject({
        email: newEmail,
        pendingEmail: null,
        emailVerified: true,
      });
      expect((await signIn(newEmail)).res.status).toBe(200);
    });

    it('refuses an email another account uses', async () => {
      const a = account();
      const b = account();
      const { token } = await signIn(a.email);
      const res = await t
        .http()
        .post('/api/v1/auth/email/change')
        .set('Authorization', `Bearer ${token}`)
        .send({ newEmail: b.email, password: PASSWORD })
        .expect(409);
      expect(res.body.message).toBe(MESSAGES.auth.emailTaken);
    });

    it('verifies the email with a code', async () => {
      const { email, user } = account();
      user.emailVerifiedAt = null;
      const { token } = await signIn(email);
      const auth = { Authorization: `Bearer ${token}` };
      await t.http().post('/api/v1/auth/email/verify/send').set(auth).expect(202);
      const res = await t
        .http()
        .post('/api/v1/auth/email/verify')
        .set(auth)
        .send({ code: lastCode(t.emails, email) })
        .expect(200);
      expect(res.body.data.emailVerified).toBe(true);
      await t.http().post('/api/v1/auth/email/verify/send').set(auth).expect(409);
    });
  });

  describe('invites', () => {
    function invite(overrides: Record<string, unknown> = {}) {
      const { barangay } = seedWorkspace(t.db);
      const token = `invite-token-${++n}-abcdefghijklmnopqrstuvwxyz`;
      const term = t.db.seed('councilTerm', {
        barangayId: barangay.id,
        label: 'Term',
        status: 'ACTIVE',
      });
      const official = t.db.seed('councilOfficial', {
        termId: term.id,
        barangayId: barangay.id,
        position: 'TREASURER',
        kind: 'ELECTED',
        firstName: 'Ana',
        lastName: 'Reyes',
      });
      const row = t.db.seed('invite', {
        barangayId: barangay.id,
        email: `invitee${n}@tawiran.test`,
        role: 'SK_TREASURER',
        officialId: official.id,
        tokenHash: t.secrets.hash(token),
        expiresAt: new Date(Date.now() + 86_400_000),
        ...overrides,
      });
      return { token, row, official };
    }

    const details = { firstName: 'Ana', lastName: 'Reyes', password: 'invitee passphrase' };

    it('shows what the invite is for, then creates the account, links the seat and signs in', async () => {
      const { token, row, official } = invite();
      const preview = await t.http().get(`/api/v1/auth/invites/${token}`).expect(200);
      expect(preview.body.data).toMatchObject({
        email: row.email,
        role: 'SK_TREASURER',
        accountExists: false,
      });
      expect(preview.body.data.workspace).toMatchObject({
        name: 'Tawiran',
        municipality: 'Santa Cruz',
      });

      const res = await t
        .http()
        .post('/api/v1/auth/invites/accept')
        .send({ token, ...details })
        .expect(200);
      expect(res.body.data.user).toMatchObject({
        email: row.email,
        role: 'SK_TREASURER',
        emailVerified: true,
      });
      expect(refreshCookie(res)).toBeDefined();
      expect(official.userId).toBe(res.body.data.user.id);

      const again = await t
        .http()
        .post('/api/v1/auth/invites/accept')
        .send({ token, ...details })
        .expect(404);
      expect(again.body.message).toBe(MESSAGES.auth.inviteInvalid);
    });

    it('refuses expired and cancelled invites', async () => {
      const expired = invite({ expiresAt: new Date(Date.now() - 1000) });
      const revoked = invite({ revokedAt: new Date() });
      await t.http().get(`/api/v1/auth/invites/${expired.token}`).expect(404);
      await t
        .http()
        .post('/api/v1/auth/invites/accept')
        .send({ token: revoked.token, ...details })
        .expect(404);
    });

    it('refuses when the email already has an account, and leaves the invite open', async () => {
      const { token, row } = invite();
      seedUser(t.db, { email: row.email, role: 'KK_MEMBER' });
      const res = await t
        .http()
        .post('/api/v1/auth/invites/accept')
        .send({ token, ...details })
        .expect(409);
      expect(res.body.message).toBe(MESSAGES.auth.inviteEmailHasAccount);
      expect(t.db.table('invite').find((i) => i.id === row.id)?.acceptedAt).toBeNull();
    });
  });
});
