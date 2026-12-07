import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { MESSAGES } from '@esk/validation';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configure-app.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('GET /api/v1/health', () => {
  let app: NestExpressApplication;
  const prisma = { $queryRaw: vi.fn(), $disconnect: vi.fn(), onModuleDestroy: vi.fn() };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('answers 200 with { data } when the database is up', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{ '?column?': 1 }]);

    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);

    expect(res.body.data).toMatchObject({ status: 'ok', database: 'up' });
    expect(typeof res.body.data.uptimeSeconds).toBe('number');
  });

  it('answers 503 in the shared error shape when the database is down', async () => {
    prisma.$queryRaw.mockRejectedValueOnce(new Error('connection refused'));

    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(503);

    expect(res.body).toEqual({ statusCode: 503, message: MESSAGES.common.databaseDown });
  });

  it('answers unknown routes in the shared error shape', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/nowhere').expect(404);
    expect(res.body).toMatchObject({ statusCode: 404 });
    expect(typeof res.body.message).toBe('string');
  });

  it('sends security headers and allows the web origin', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([]);
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:3001');

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:3001');
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it('serves the Swagger document', async () => {
    const res = await request(app.getHttpServer()).get('/api/docs-json').expect(200);
    expect(res.body.paths).toHaveProperty('/api/v1/health');
  });
});
