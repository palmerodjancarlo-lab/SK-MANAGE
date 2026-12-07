import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    include: ['src/**/*.spec.ts', 'test/**/*.e2e-spec.ts'],
    // Booting the whole Nest app in an e2e beforeAll can take well over the 10s
    // default on a busy machine or a free CI runner.
    hookTimeout: 60_000,
    testTimeout: 30_000,
    // Tests never touch a real database: the real .env values lose to these
    // (runtime variables win over .env in @nestjs/config), and PrismaService is mocked.
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
      WEB_URL: 'http://localhost:3001',
    },
  },
});
