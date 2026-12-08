import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('.', import.meta.url)) },
  },
  test: {
    globals: true,
    exclude: ['node_modules/**', '.next/**'],
    // Forked workers fail to start on Windows when the whole pipeline runs at once.
    pool: 'threads',
    // Vitest gives a worker 60 s to start (fixed). On a busy laptop, starting many jsdom
    // workers at once can take longer, so start at most two.
    maxWorkers: 2,
    projects: [
      // Components need a DOM; starting jsdom is slow, so only .tsx tests get it.
      {
        extends: true,
        test: {
          name: 'components',
          include: ['**/*.test.tsx'],
          environment: 'jsdom',
          setupFiles: ['./vitest.setup.ts'],
          // One jsdom for all component files instead of one per file: the slow part is
          // starting jsdom. The tests keep no state between files (cleanup runs after each).
          isolate: false,
        },
      },
      {
        extends: true,
        test: { name: 'logic', include: ['**/*.test.ts'], environment: 'node' },
      },
    ],
  },
});
