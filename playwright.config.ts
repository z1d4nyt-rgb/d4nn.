import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT || 8799);
const BASE_URL = `http://127.0.0.1:${PORT}`;

// Locally we prefer the installed Google Chrome (no browser download needed).
// In CI, `npx playwright install chromium` is used instead.
const channel = !process.env.CI && process.env.PW_CHANNEL !== 'chromium' ? 'chrome' : undefined;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 30_000,
  expect: {
    timeout: 8_000,
  },
  use: {
    baseURL: BASE_URL,
    channel,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
    // Most tests run with reduced motion for speed and determinism. The
    // dedicated motion test overrides this with `test.use`.
    reducedMotion: 'reduce',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'node --disable-warning=ExperimentalWarning scripts/start-e2e-server.mjs',
    url: `${BASE_URL}/api/health`,
    reuseExistingServer: false,
    timeout: 60_000,
    stdout: 'pipe',
    stderr: 'pipe',
  },
});
