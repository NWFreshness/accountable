import { test as base, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { TEST_DB } from '../playwright.config'

/** Restore the sample data in the test database, as `npm run seed -- --yes` does. */
export function reseed() {
  execFileSync('uv', ['run', 'python', '-m', 'backend.app.seed', '--yes'], {
    env: { ...process.env, ACCOUNTABLE_DB: TEST_DB },
    stdio: 'pipe',
  })
}

/**
 * Every test starts from fresh sample data, and fails if the browser logs an error or warning
 * (success criterion 8: no errors in the console).
 */
export const test = base.extend<{ consoleProblems: string[] }>({
  consoleProblems: [
    async ({ page }, use) => {
      reseed()
      const problems: string[] = []
      page.on('console', (m) => {
        if (m.type() === 'error' || m.type() === 'warning')
          problems.push(`${m.type()}: ${m.text()}`)
      })
      page.on('pageerror', (e) => problems.push(`page error: ${e.message}`))
      await use(problems)
      expect(problems, 'browser console problems').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

/** Read the API the way the app does, through the dev server's proxy. */
export async function apiGet<T>(page: import('@playwright/test').Page, path: string): Promise<T> {
  const res = await page.request.get(`/api${path}`)
  expect(res.ok()).toBeTruthy()
  return res.json()
}
