import type { Page } from '@playwright/test'
import { TEST_PASSWORD, TEST_PEOPLE, expect, signedOut, test } from './fixtures'

test.use(signedOut)

function signInScreen(page: Page) {
  return page.getByRole('heading', { name: 'Sign in', level: 1 })
}

async function signIn(page: Page, password = TEST_PASSWORD) {
  await page.getByLabel('Email').fill(TEST_PEOPLE.ana.email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

/** Drop the browser's log of a request the server refused on purpose. */
function allowRefused(problems: string[], status: number) {
  const kept = problems.filter((p) => !p.includes(`status of ${status}`))
  problems.splice(0, problems.length, ...kept)
}

test('signed out, every path shows the sign-in screen and no top bar', async ({ page }) => {
  for (const path of ['/', '/deals', '/contacts/1', '/nope']) {
    await page.goto(path)
    await expect(signInScreen(page)).toBeVisible()
    await expect(page).toHaveURL(path)
    await expect(page.getByRole('navigation', { name: 'Sections' })).toHaveCount(0)
  }
})

test('signing in opens the page that was asked for', async ({ page }) => {
  await page.goto('/deals/3')
  await signIn(page)
  await expect(page.getByRole('navigation', { name: 'Sections' })).toBeVisible()
  await expect(signInScreen(page)).toHaveCount(0)
  await expect(page).toHaveURL('/deals/3')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test('a wrong password says so', async ({ page, consoleProblems }) => {
  await page.goto('/')
  await signIn(page, 'not-the-password')
  await expect(page.getByText('Email or password is incorrect.')).toBeVisible()
  await expect(signInScreen(page)).toBeVisible()
  allowRefused(consoleProblems, 401)
})

test('an empty field is caught before sending', async ({ page }) => {
  const sent: string[] = []
  page.on('request', (r) => {
    if (r.url().includes('/api/test-sign-in')) sent.push(r.url())
  })
  await page.goto('/')
  await page.getByLabel('Email').fill(TEST_PEOPLE.ana.email)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByLabel('Password')).toHaveJSProperty('validity.valueMissing', true)
  await expect(signInScreen(page)).toBeVisible()
  expect(sent).toEqual([])
})

test('the session lasts across a reload and a new tab', async ({ page, context }) => {
  await page.goto('/deals')
  await signIn(page)
  await expect(page.getByRole('heading', { name: 'Deals', level: 1 })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Deals', level: 1 })).toBeVisible()
  const tab = await context.newPage()
  await tab.goto('/organizations')
  await expect(tab.getByRole('heading', { name: 'Organizations', level: 1 })).toBeVisible()
})

test('a session the server ended returns to sign-in, then to the same page', async ({
  page,
  consoleProblems,
}) => {
  await page.goto('/deals')
  await signIn(page)
  await expect(page.getByRole('heading', { name: 'Deals', level: 1 })).toBeVisible()
  await page.route(
    '**/api/organizations',
    (route) => route.fulfill({ status: 401, json: { detail: 'Sign in required' } }),
    { times: 1 },
  )
  await page
    .getByRole('navigation', { name: 'Sections' })
    .getByRole('link', { name: 'Organizations' })
    .click()
  await expect(signInScreen(page)).toBeVisible()
  await expect(page).toHaveURL('/organizations')
  await signIn(page)
  await expect(page.getByRole('heading', { name: 'Organizations', level: 1 })).toBeVisible()
  allowRefused(consoleProblems, 401)
})

test('Sign out shows the sign-in screen, and the back button shows no data', async ({ page }) => {
  await page.goto('/organizations')
  await signIn(page)
  await expect(page.getByRole('heading', { name: 'Organizations', level: 1 })).toBeVisible()
  await page.goto('/deals')
  await expect(page.getByRole('heading', { name: 'Deals', level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'Account menu' }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(signInScreen(page)).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL('/organizations')
  await expect(signInScreen(page)).toBeVisible()
  await expect(page.locator('table.data')).toHaveCount(0)
})

test('the API refuses a call without a token', async ({ request }) => {
  const res = await request.get('/api/deals')
  expect(res.status()).toBe(401)
  expect(await res.json()).toEqual({ detail: 'Sign in required' })
})
