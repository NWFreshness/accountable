import { defineConfig } from '@playwright/test'

// The tests run their own servers, on their own ports and database, so `npm test`
// needs nothing else running and never touches data/accountable.db.
export const API_PORT = '8011'
export const WEB_PORT = '5181'
export const TEST_DB = 'data/e2e-test.db'
// Test sign-in on a SQLite file, with the Supabase settings blanked. uvicorn is started directly,
// so .env is never read and nothing here can reach the team's data.
export const TEST_API_ENV = {
  DATABASE_URL: `sqlite:///${TEST_DB}`,
  ACCOUNTABLE_TEST_SIGN_IN: '1',
  SUPABASE_URL: '',
  SUPABASE_PUBLISHABLE_KEY: '',
}
// Every process the tests start inherits these, so none can pick up the team's database.
Object.assign(process.env, TEST_API_ENV)

export default defineConfig({
  testDir: 'e2e',
  // One database is shared by the tests, so they run one at a time.
  workers: 1,
  fullyParallel: false,
  reporter: 'list',
  timeout: 30_000,
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      // A fresh database each run, so the migrations always build it from the current schema.
      command: `node -e "require('fs').rmSync('${TEST_DB}', { force: true })" && uv run uvicorn backend.app.main:app --port ${API_PORT}`,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      env: TEST_API_ENV,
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
