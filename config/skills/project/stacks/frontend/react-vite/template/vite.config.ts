import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // The router plugin goes first: it writes src/routeTree.gen.ts before React compiles it.
  plugins: [tanstackRouter({ target: 'react', autoCodeSplitting: true }), react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    host: '0.0.0.0',
    port: @@PORT@@,
    strictPort: true,
    // Docker Desktop does not forward file events from the host: poll inside the container.
    watch: { usePolling: process.env.USE_POLLING === 'true' },
    proxy: {
      '/api': {
        target: process.env.API_PROXY_TARGET ?? 'http://localhost:@@BACKEND_PORT@@',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.unit-test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
  },
});
