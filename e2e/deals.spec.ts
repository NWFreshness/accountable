import { apiGet, expect, test } from './fixtures'
import { confirmDelete, dialog, isSortedBy, row, rows, save, search } from './helpers'

test.beforeEach(async ({ page }) => {
  await page.goto('/deals')
})

test('add a deal with only a name and value', async ({ page }) => {
  await page.getByRole('main').getByRole('button', { name: 'Add deal' }).click()
  await dialog(page).getByLabel('Name').fill('Spring promotion')
  await dialog(page).getByLabel('Value (USD)').fill('15000')
  await save(page, 'Add deal')
  await page.reload()
  await expect(row(page, 'Spring promotion')).toContainText('New')
  await expect(row(page, 'Spring promotion')).toContainText('$15,000')
  await expect(row(page, 'Spring promotion')).toContainText('10%')
})

test('a deal needs a value', async ({ page }) => {
  await page.getByRole('main').getByRole('button', { name: 'Add deal' }).click()
  await dialog(page).getByLabel('Name').fill('No value')
  await dialog(page).getByRole('button', { name: 'Add deal' }).click()
  await expect(dialog(page).locator('#f-value-error')).toHaveText('Required')
})

test('search, sort, and late deals stand out', async ({ page }) => {
  await search(page, 'Fairhaven')
  await expect(rows(page)).toHaveCount(2)
  await expect(row(page, 'Multi-site rollout').getByText('Late')).toBeVisible()
  await search(page, '')
  const { first, second } = await isSortedBy(page, 'Value', 5)
  // Numbers sort largest first on the first click.
  const dollars = first.map((v) => Number(v.replace(/[$,]/g, '')))
  expect(dollars).toEqual([...dollars].sort((a, b) => b - a))
  expect(second).toEqual([...first].reverse())
})

test('edit a deal to Won makes its contact a customer and logs the change', async ({ page }) => {
  await row(page, 'Fleet tracking pilot')
    .getByRole('button', { name: 'Edit Fleet tracking pilot' })
    .click()
  await dialog(page).getByLabel('Stage').selectOption('Won')
  await save(page, 'Save')
  await page.reload()
  await expect(row(page, 'Fleet tracking pilot')).toContainText('100%')
  await row(page, 'Fleet tracking pilot').click()
  await expect(page.getByTestId('timeline-entry').first()).toContainText('Moved from New to Won')
  await page.getByRole('link', { name: 'Omar Haddad' }).click()
  await expect(page.getByText('Customer', { exact: true })).toBeVisible()
})

test('delete a deal deletes its activities', async ({ page }) => {
  await row(page, 'Patient portal').getByRole('button', { name: 'Delete Patient portal' }).click()
  await confirmDelete(page, 'deal', 'Its 3 activities will be deleted.')
  await page.reload()
  await expect(row(page, 'Patient portal')).toHaveCount(0)
  const priya = (await apiGet<{ id: number; name: string }[]>(page, '/contacts')).find(
    (c) => c.name === 'Priya Nair',
  )!
  const detail = await apiGet<{ timeline: { deal_name: string | null }[] }>(
    page,
    `/contacts/${priya.id}`,
  )
  expect(detail.timeline.some((a) => a.deal_name === 'Patient portal')).toBe(false)
})

test('a deal page shows its organization, contact and details', async ({ page }) => {
  await row(page, 'Data warehouse').click()
  await expect(page.getByRole('heading', { name: 'Data warehouse', level: 1 })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Lumen Analytics' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Iris Moreau' })).toBeVisible()
  await expect(page.getByText('$94,400')).toBeVisible() // expected revenue: $118,000 at 80%
})
