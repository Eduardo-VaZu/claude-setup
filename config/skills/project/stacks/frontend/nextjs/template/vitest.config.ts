import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Vitest renders Client Components and hooks; async Server Components are out of its reach.
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.unit-test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
  },
});
