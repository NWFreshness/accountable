import { defineConfig } from '@playwright/test'

// The tests run their own servers, on their own ports and database, so `npm test`
// needs nothing else running and never touches data/accountable.db.
export const API_PORT = '8011'
export const WEB_PORT = '5181'
export const TEST_DB = 'data/e2e-test.db'

export default defineConfig({
  testDir: 'e2e',
  // One database is shared by the tests, so they run one at a time.
  workers: 1,
  fullyParallel: false,
  // CI also writes an HTML report, uploaded when the run fails.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  timeout: 30_000,
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: `uv run uvicorn backend.app.main:app --port ${API_PORT}`,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      env: { ACCOUNTABLE_DB: TEST_DB },
      reuseExistingServer: false,
    },
    {
      // --bypass-lock: Vite otherwise refuses to start while `npm run dev` is running.
      command: 'npm -w frontend run dev -- --bypass-lock',
      url: `http://localhost:${WEB_PORT}`,
      env: { API_PORT, WEB_PORT },
      reuseExistingServer: false,
    },
  ],
})
