import { join } from 'node:path';
import type { NextConfig } from 'next';

const API_URL = process.env.API_URL ?? 'http://localhost:3001';

const config: NextConfig = {
  output: 'standalone',
  // Monorepo: trace dependencies from the workspace root so the standalone build is complete.
  outputFileTracingRoot: join(import.meta.dirname, '../..'),
  // The browser only talks to this origin; /api is forwarded to the NestJS API.
  // Same origin means the refresh-token cookie works without CORS or SameSite=None.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_URL}/api/:path*` }];
  },
  poweredByHeader: false,
  agentRules: false,
  devIndicators: false,
};

export default config;
