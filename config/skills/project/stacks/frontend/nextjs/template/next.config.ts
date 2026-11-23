import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Server hosting: a self-contained server.js the prod image runs.
  output: 'standalone',
  // In development /api goes to the backend inside the compose network; in production the load
  // balancer routes /api before a request reaches Next.
  async rewrites() {
    const target = process.env.API_PROXY_TARGET ?? 'http://localhost:@@BACKEND_PORT@@';
    return Promise.resolve([{ source: '/api/:path*', destination: `${target}/:path*` }]);
  },
};

export default nextConfig;
