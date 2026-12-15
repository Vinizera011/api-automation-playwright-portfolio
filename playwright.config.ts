import 'dotenv/config';
import { defineConfig } from '@playwright/test';

const baseURL = process.env.API_BASE_URL ?? 'http://127.0.0.1:4100';
const parsedBaseURL = new URL(baseURL);
if (!['127.0.0.1', 'localhost'].includes(parsedBaseURL.hostname)) {
  throw new Error('API_BASE_URL must point to the local demo API (localhost or 127.0.0.1).');
}

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  forbidOnly: process.env.CI === 'true',
  retries: 0,
  workers: 1,
  reporter: [
    ['list'],
    [
      'html',
      {
        title: 'API Automation | Playwright Portfolio',
        outputFolder: 'playwright-report',
        open: 'never',
      },
    ],
    ['./reporters/summary-reporter.ts'],
  ],
  use: {
    baseURL,
    trace: 'off',
  },
  timeout: 15_000,
  expect: {
    timeout: 5_000,
  },
  webServer: {
    command: 'node demo-api/server.mjs',
    url: `${baseURL}/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 10_000,
    env: {
      PORT: process.env.PORT ?? '4100',
      DEMO_API_TOKEN: process.env.DEMO_API_TOKEN ?? process.env.API_TOKEN ?? 'demo-token',
    },
  },
});
