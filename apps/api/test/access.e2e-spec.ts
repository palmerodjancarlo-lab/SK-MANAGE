import { Controller, Get } from '@nestjs/common';
import { MESSAGES } from '@esk/validation';
import { CurrentUser, Permission, Public, SignedIn } from '../src/common/auth/decorators.js';
import type { AuthUser } from '../src/common/auth/auth-user.js';
import { createTestApp, seedUser, seedWorkspace, type TestApp } from './support/test-app.js';

@Controller('probe')
class ProbeController {
  @Public()
  @Get('public')
  open() {
    return { ok: true };
  }

  @SignedIn()
  @Get('signed-in')
  mine(@CurrentUser() user: AuthUser) {
    return { id: user.id };
  }

  @Permission('audit-logs.read')
  @Get('audit')
  audit() {
    return { ok: true };
  }

  @Get('forgotten')
  forgotten() {
    return { ok: true };
  }
}

describe('Access rules (JwtAuthGuard + PermissionsGuard)', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp({ controllers: [ProbeController] });
  });
  afterAll(() => t.close());

  async function tokenFor(role: string, data: Record<string, unknown> = {}) {
    const { barangay } = seedWorkspace(t.db);
    const user = seedUser(t.db, {
      email: `${role.toLowerCase()}${Math.random()}@t.test`,
      role,
      barangayId: barangay.id,
      ...data,
    });
    return { user, token: await t.jwt.signAsync({ sub: user.id, role }) };
  }

  it('lets anyone call @Public() routes', async () => {
    await t.http().get('/api/v1/probe/public').expect(200);
  });

  it('needs a sign-in for @SignedIn() routes', async () => {
    const res = await t.http().get('/api/v1/probe/signed-in').expect(401);
    expect(res.body.message).toBe(MESSAGES.common.unauthorized);
    const { user, token } = await tokenFor('KK_MEMBER');
    const ok = await t
      .http()
      .get('/api/v1/probe/signed-in')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(ok.body.id).toBe(user.id);
  });

  it('checks @Permission() against the permission map', async () => {
    const admin = await tokenFor('WORKSPACE_ADMIN');
    const secretary = await tokenFor('SK_SECRETARY');
    await t
      .http()
      .get('/api/v1/probe/audit')
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);
    const res = await t
      .http()
      .get('/api/v1/probe/audit')
      .set('Authorization', `Bearer ${secretary.token}`)
      .expect(403);
    expect(res.body.message).toBe(MESSAGES.common.forbidden);
  });

  it('refuses routes that declare no access rule, even for a super admin', async () => {
    const { token } = await tokenFor('SUPER_ADMIN', { barangayId: null });
    await t
      .http()
      .get('/api/v1/probe/forgotten')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);
  });

  it('uses the role in the database, not the one in the token', async () => {
    const { user } = await tokenFor('SK_SECRETARY');
    const forged = await t.jwt.signAsync({ sub: user.id, role: 'WORKSPACE_ADMIN' });
    await t.http().get('/api/v1/probe/audit').set('Authorization', `Bearer ${forged}`).expect(403);
  });

  it('refuses workspace accounts while the workspace is suspended', async () => {
    const { user, token } = await tokenFor('SK_CHAIRPERSON');
    t.db.table('barangay').find((b) => b.id === user.barangayId)!.workspaceStatus = 'SUSPENDED';
    const res = await t
      .http()
      .get('/api/v1/probe/signed-in')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);
    expect(res.body.message).toBe(MESSAGES.auth.workspaceNotActive);
  });

  it('refuses tokens signed with another secret', async () => {
    const { JwtService } = await import('@nestjs/jwt');
    const { user } = await tokenFor('SK_SECRETARY');
    const other = new JwtService({ secret: 'x'.repeat(40) });
    const token = await other.signAsync(
      { sub: user.id, role: 'SK_SECRETARY' },
      { issuer: 'esk-api', audience: 'esk-web' },
    );
    await t
      .http()
      .get('/api/v1/probe/signed-in')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
  });
});
