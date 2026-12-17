import process from 'node:process';
import { defineConfig, devices } from '@playwright/test';

const hugoPort = 1315;
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${hugoPort}`;
const hugoServerCommand = [
  'npx hugo server --environment testing',
  `--port ${hugoPort} --noHTTPCache --disableFastRender`,
].join(' ');
const chromiumExecutablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;

export default defineConfig({
  testDir: 'playwright/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  expect: { timeout: 10000 },
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: hugoServerCommand,
        url: `${baseURL}/`,
        reuseExistingServer: !process.env.CI,
        timeout: 300000,
      },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: chromiumExecutablePath
          ? { executablePath: chromiumExecutablePath }
          : {},
      },
    },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
