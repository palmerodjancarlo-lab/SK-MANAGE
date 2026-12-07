import { MESSAGES } from '@esk/validation';
import { PROXY_SECRET_HEADER } from '../src/common/security/proxy-secret.middleware.js';
import { createTestApp, type TestApp } from './support/test-app.js';

const SECRET = 'a-test-proxy-secret-that-is-long-enough-1234';

describe('Only requests through the web app (PROXY_SHARED_SECRET)', () => {
  let t: TestApp;
  beforeAll(async () => {
    // Each test file runs in its own worker, so this does not reach other files.
    process.env.PROXY_SHARED_SECRET = SECRET;
    t = await createTestApp();
  });
  afterAll(async () => {
    await t.close();
    process.env.PROXY_SHARED_SECRET = '';
  });

  it('refuses a request without the header or with a wrong one', async () => {
    const missing = await t.http().get('/api/v1/locations/regions').expect(403);
    expect(missing.body).toEqual({ statusCode: 403, message: MESSAGES.common.directAccess });
    await t
      .http()
      .get('/api/v1/locations/regions')
      .set(PROXY_SECRET_HEADER, `${SECRET}x`)
      .expect(403);
    await t.http().get('/api/v1/locations/regions').set(PROXY_SECRET_HEADER, 'short').expect(403);
    await t.http().post('/api/v1/auth/login').send({}).expect(403);
    await t.http().get('/api/docs').expect(403);
    await t.http().get('/api/v1/nothing-here').expect(403);
  });

  it('lets requests with the right header through', async () => {
    await t.http().get('/api/v1/locations/regions').set(PROXY_SECRET_HEADER, SECRET).expect(200);
    await t.http().post('/api/v1/auth/login').set(PROXY_SECRET_HEADER, SECRET).send({}).expect(400);
  });

  it("keeps Render's health check open", async () => {
    await t.http().get('/api/v1/health').expect(200);
  });
});
