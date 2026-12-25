import { defineConfig } from '@playwright/test';

/** Runs against a production build: npm run build, then npm run test:e2e. Uses the installed Chrome. */
export default defineConfig({
  testDir: 'tests/e2e', timeout: 60_000, workers: 3, fullyParallel: true, reporter: 'list',
  use: { baseURL: process.env.E2E_BASE ?? 'http://localhost:3100', channel: process.env.E2E_CHANNEL ?? 'chrome', viewport: { width: 1280, height: 720 }, launchOptions: { args: ['--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])] } },
  webServer: process.env.E2E_BASE ? undefined : { command: 'npm run start -- -p 3100', url: 'http://localhost:3100/api/health', reuseExistingServer: true, env: { AUTH_SECRET: 'end-to-end-test-secret-0123456789abcdef', ADMIN_EMAILS: 'owner@example.com', ADMIN_PASSCODE: 'end-to-end-passcode', ALLOW_INSECURE_COOKIES: '1' } },
});
