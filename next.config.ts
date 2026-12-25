import type { NextConfig } from 'next';

const pages = process.env.GITOPOLIS_STATIC === '1';
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
const dev = process.env.NODE_ENV === 'development';

/** Next needs inline scripts for hydration data, so script-src allows them. Everything else is same-origin. */
const csp = [
  "default-src 'self'", `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`, "style-src 'self' 'unsafe-inline'", "font-src 'self'",
  "img-src 'self' data: blob: https://avatars.githubusercontent.com", `connect-src 'self' https://api.github.com https://avatars.githubusercontent.com${dev ? ' ws:' : ''}`,
  "worker-src 'self' blob:", "media-src 'self' blob:", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
].join('; ');

const config: NextConfig = {
  reactStrictMode: true,
  agentRules: false,
  devIndicators: false,
  poweredByHeader: false,
  // Server-only files end in .api.ts, so the static GitHub Pages build simply does not see them.
  pageExtensions: pages ? ['tsx', 'ts'] : ['tsx', 'ts', 'api.ts', 'api.tsx'],
  ...(pages ? { output: 'export' as const, basePath, trailingSlash: true, images: { unoptimized: true } } : {
    async headers() {
      return [{ source: '/:path*', headers: [
        { key: 'Content-Security-Policy', value: csp }, { key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-Frame-Options', value: 'DENY' }, { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }, { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
      ] }];
    },
  }),
};
export default config;
