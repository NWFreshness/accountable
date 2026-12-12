import type { Page } from '@playwright/test'
import { apiPost, expect, test } from './fixtures'

const box = (page: Page) => page.getByRole('combobox', { name: 'Search' })
const list = (page: Page) => page.getByRole('listbox', { name: 'Search results' })

test.beforeEach(async ({ page }) => {
  const org = await apiPost<{ id: number }>(page, '/organizations', { name: 'Acme Tools' })
  await apiPost(page, '/contacts', { name: 'Ada Acme', organization_id: org.id })
  await apiPost(page, '/deals', { name: 'Big ACME renewal', value: 5000, organization_id: org.id })
  await page.goto('/')
})

test('finds an organization, its contacts and its deals by part of a name in any case', async ({
  page,
}) => {
  for (const q of ['acme', 'ACME', 'cMe']) {
    await box(page).fill(q)
    await expect(list(page).getByRole('group', { name: 'Organizations' })).toContainText(
      'Acme Tools',
    )
    await expect(list(page).getByRole('group', { name: 'Contacts' })).toContainText(
      'Ada AcmeAcme Tools',
    )
    await expect(list(page).getByRole('group', { name: 'Deals' })).toContainText(
      'Big ACME renewalAcme ToolsNew',
    )
  }
})

test('a click opens the organization, clears the box and closes the list', async ({ page }) => {
  await box(page).fill('acme')
  await list(page).getByRole('option', { name: 'Acme Tools', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Acme Tools' })).toBeVisible()
  await expect(page).toHaveURL(/\/organizations\/\d+$/)
  await expect(box(page)).toHaveValue('')
  await expect(list(page)).toBeHidden()
})

test('Down, Down, Enter opens the second result', async ({ page }) => {
  await box(page).fill('acme')
  await expect(list(page).getByRole('option')).toHaveCount(3)
  await box(page).press('ArrowDown')
  await box(page).press('ArrowDown')
  await box(page).press('Enter')
  await expect(page.getByRole('heading', { name: 'Ada Acme' })).toBeVisible()
  await expect(page).toHaveURL(/\/contacts\/\d+$/)
})

test('Esc closes the list', async ({ page }) => {
  await box(page).fill('acme')
  await expect(list(page)).toBeVisible()
  await box(page).press('Escape')
  await expect(list(page)).toBeHidden()
})

test('says when nothing matches', async ({ page }) => {
  await box(page).fill('zzz')
  await expect(list(page)).toHaveText("No organizations, contacts or deals match 'zzz'.")
})

test('the search box is on record pages and the not-found page', async ({ page }) => {
  await box(page).fill('ada')
  await list(page)
    .getByRole('option', { name: /Ada Acme/ })
    .click()
  await expect(page.getByRole('heading', { name: 'Ada Acme' })).toBeVisible()
  await expect(box(page)).toBeVisible()
  await page.goto('/nope')
  await box(page).fill('acme')
  await expect(list(page).getByRole('option')).toHaveCount(3)
})
