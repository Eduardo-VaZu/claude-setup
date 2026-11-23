// Unit suite: pure code, no database. SWC compiles the tests with the decorator metadata Nest's
// DI reads (Vite's own transform drops it). Nest 12 ships ESM only, which Vitest loads natively.
import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
    include: ['src/**/tests/**/*.unit-spec.ts'],
    environment: 'node',
  },
});
