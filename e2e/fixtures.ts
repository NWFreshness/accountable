import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { TEST_API_ENV } from '../playwright.config'

/** The two test sign-in people (decision 20), as backend/app/auth.py defines them. */
export const TEST_PEOPLE = {
  ana: { email: 'ana@example.test', name: 'Ana Ruiz' },
  ben: { email: 'ben@example.test', name: null },
} as const
export const TEST_PASSWORD = 'test-password'
export type Who = keyof typeof TEST_PEOPLE

// Where the frontend's test sign-in keeps its token.
const SESSION_KEY = 'accountable-test-session'
// The token each page's API calls send, set by signInAs.
const tokens = new WeakMap<Page, string>()

/** Restore the sample data in the test database, as `npm run seed -- --yes` does. */
export function reseed() {
  execFileSync('uv', ['run', 'python', '-m', 'backend.app.seed', '--yes'], {
    env: { ...process.env, ...TEST_API_ENV },
    stdio: 'pipe',
  })
}

async function testToken(request: APIRequestContext, who: Who): Promise<string> {
  const res = await request.post('/api/test-sign-in', {
    data: { email: TEST_PEOPLE[who].email, password: TEST_PASSWORD },
  })
  expect(res.ok(), `test sign-in as ${who}`).toBeTruthy()
  return (await res.json()).access_token
}

/**
 * Sign the page in as a test person without typing a password. Takes effect on the page's
 * next navigation; the API helpers below send the same token at once.
 */
export async function signInAs(page: Page, who: Who) {
  const token = await testToken(page.request, who)
  tokens.set(page, token)
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [SESSION_KEY, token])
}

/**
 * Every test starts from fresh sample data, signed in as Ana unless it uses `signedOut`, and
 * fails if the browser logs an error or warning (success criterion 8: no errors in the console).
 */
export const test = base.extend<{ signedIn: boolean; consoleProblems: string[] }>({
  signedIn: [true, { option: true }],
  consoleProblems: [
    async ({ page, signedIn }, use) => {
      reseed()
      if (signedIn) await signInAs(page, 'ana')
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

/** `test.use(signedOut)`: the tests in this file start signed out. */
export const signedOut = { signedIn: false }

export { expect }

function headers(page: Page): Record<string, string> {
  const token = tokens.get(page)
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function ok<T>(res: import('@playwright/test').APIResponse): Promise<T> {
  expect(res.ok(), `${res.url()} answered ${res.status()}`).toBeTruthy()
  return res.json()
}

/** Call the API the way the app does, through the dev server's proxy, signed in as the page is. */
export async function apiGet<T>(page: Page, path: string): Promise<T> {
  return ok(await page.request.get(`/api${path}`, { headers: headers(page) }))
}

export async function apiPost<T>(page: Page, path: string, data: unknown): Promise<T> {
  return ok(await page.request.post(`/api${path}`, { headers: headers(page), data }))
}

export async function apiPatch<T>(page: Page, path: string, data: unknown): Promise<T> {
  return ok(await page.request.patch(`/api${path}`, { headers: headers(page), data }))
}
