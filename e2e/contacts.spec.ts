import { apiGet, expect, test } from './fixtures'
import { confirmDelete, dialog, isSortedBy, row, rows, save, search } from './helpers'

test.beforeEach(async ({ page }) => {
  await page.goto('/contacts')
})

test('add a lead with only a name, and a customer with an organization', async ({ page }) => {
  await page.getByRole('button', { name: 'Add contact' }).click()
  await dialog(page).getByLabel('Name').fill('Nora Quinn')
  await save(page, 'Add contact')

  await page.getByRole('button', { name: 'Add contact' }).click()
  await dialog(page).getByLabel('Name').fill('Ezra Stone')
  await dialog(page).getByLabel('Status').selectOption('customer')
  await dialog(page).getByLabel('Organization').selectOption({ label: 'Meridian Foods' })
  await save(page, 'Add contact')

  await page.reload()
  await expect(row(page, 'Nora Quinn')).toContainText('Lead')
  await expect(row(page, 'Ezra Stone')).toContainText('Customer')
  await expect(row(page, 'Ezra Stone')).toContainText('Meridian Foods')
})

test('filter by status', async ({ page }) => {
  const all = await rows(page).count()
  for (const status of ['Lead', 'Qualified', 'Customer']) {
    await page
      .getByRole('group', { name: 'Filter by status' })
      .getByRole('button', { name: new RegExp(`^${status}`) })
      .click()
    await expect(page).toHaveURL(new RegExp(`status=${status.toLowerCase()}`))
    await expect
      .poll(async () => [...new Set(await rows(page).locator('td:nth-child(2)').allInnerTexts())])
      .toEqual([status])
  }
  await page.getByRole('button', { name: /^All/ }).click()
  await expect(rows(page)).toHaveCount(all)
})

test('search and sort', async ({ page }) => {
  await search(page, 'okafor')
  await expect(rows(page)).toHaveCount(1)
  await search(page, '')
  const { first, second } = await isSortedBy(page, 'Organization', 3)
  expect(second).toEqual([...first].reverse())
})

test('edit a contact', async ({ page }) => {
  await row(page, 'Hannah Kim').getByRole('button', { name: 'Edit Hannah Kim' }).click()
  await dialog(page).getByLabel('Status').selectOption('qualified')
  await dialog(page).getByLabel('Job title').fill('Operations lead')
  await save(page, 'Save')
  await page.reload()
  await expect(row(page, 'Hannah Kim')).toContainText('Qualified')
  await expect(row(page, 'Hannah Kim')).toContainText('Operations lead')
})

test('delete a contact deletes their activities and keeps their deals', async ({ page }) => {
  await row(page, 'Dana Okafor').getByRole('button', { name: 'Delete Dana Okafor' }).click()
  await confirmDelete(
    page,
    'contact',
    'Their 1 activity will be deleted. 2 deals will be kept, with no main contact.',
  )
  await page.reload()
  await expect(row(page, 'Dana Okafor')).toHaveCount(0)
  const deals = await apiGet<{ name: string; contact_id: number | null }[]>(page, '/deals')
  expect(deals.find((d) => d.name === 'Multi-site rollout')?.contact_id).toBeNull()
})

test('a contact page shows their organization, deals and timeline', async ({ page }) => {
  await row(page, 'Priya Nair').click()
  await expect(page.getByRole('heading', { name: 'Priya Nair', level: 1 })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Orchard Health' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Patient portal' }).first()).toBeVisible()
  await expect(page.getByTestId('timeline-entry').first()).toBeVisible()
  await page.getByRole('link', { name: 'Orchard Health' }).click()
  await expect(page.getByRole('heading', { name: 'Orchard Health', level: 1 })).toBeVisible()
})
