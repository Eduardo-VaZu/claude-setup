// Integration suite: the real app over HTTP against <DB_NAME>_test. One file at a time: the files
// share one database and its migrations table.
import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
    include: ['test/**/*.int-spec.ts'],
    environment: 'node',
    setupFiles: ['test/support/env.ts'],
    fileParallelism: false,
    hookTimeout: 30_000,
  },
});
