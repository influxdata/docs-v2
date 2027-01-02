import process from 'node:process';
import { defineConfig, devices } from '@playwright/test';

const externalURL = process.env.PLAYWRIGHT_BASE_URL;
const baseURL = externalURL ?? 'http://localhost:1315';
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
const chrome = {
  ...devices['Desktop Chrome'],
  launchOptions: executablePath ? { executablePath } : {},
};

export default defineConfig({
  testDir: 'playwright',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  expect: { timeout: 10_000 },
  use: { baseURL, trace: 'retain-on-failure' },
  webServer: externalURL
    ? undefined
    : {
        command: 'node playwright/support/serve-site.mjs',
        url: baseURL,
        reuseExistingServer: false,
        stdout: 'pipe',
      },
  projects: [
    {
      name: 'static',
      testDir: 'playwright/static',
      use: { ...chrome, javaScriptEnabled: false },
    },
    { name: 'chromium', testDir: 'playwright/e2e', use: chrome },
  ],
});
