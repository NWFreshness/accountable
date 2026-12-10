import { apiGet, expect, test } from './fixtures'
import { confirmDelete, dialog, firstColumn, isSortedBy, row, rows, save, search } from './helpers'

test.beforeEach(async ({ page }) => {
  await page.goto('/organizations')
})

test('add an organization with only its name, find it, and see it after a reload', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Add organization' }).click()
  await dialog(page).getByLabel('Name').fill('Quayside Dental')
  await save(page, 'Add organization')
  await search(page, 'quayside')
  await expect(rows(page)).toHaveCount(1)
  await page.reload()
  await search(page, 'Quayside')
  await expect(row(page, 'Quayside Dental')).toBeVisible()
})

test('an organization needs a name', async ({ page }) => {
  await page.getByRole('button', { name: 'Add organization' }).click()
  await dialog(page).getByRole('button', { name: 'Add organization' }).click()
  await expect(dialog(page).locator('#f-name-error')).toHaveText('Required')
})

test('sort by a column, both ways', async ({ page }) => {
  const { first, second } = await isSortedBy(page, 'Name', 1)
  expect(first).toEqual([...first].sort((a, b) => a.localeCompare(b)))
  expect(second).toEqual([...first].reverse())
})

test('search says when nothing matches', async ({ page }) => {
  await search(page, 'no such company')
  await expect(page.getByText('No organizations match “no such company”.')).toBeVisible()
})

test('edit an organization', async ({ page }) => {
  await row(page, 'Saltbox Hotels').getByRole('button', { name: 'Edit Saltbox Hotels' }).click()
  await dialog(page).getByLabel('Name').fill('Saltbox Hotel Group')
  await dialog(page).getByLabel('Industry').fill('Hotels')
  await save(page, 'Save')
  await page.reload()
  await expect(row(page, 'Saltbox Hotel Group')).toContainText('Hotels')
})

test('delete an organization keeps its contacts and deals', async ({ page }) => {
  await row(page, 'Lumen Analytics').getByRole('button', { name: 'Delete Lumen Analytics' }).click()
  await confirmDelete(
    page,
    'organization',
    'Its 3 contacts and 2 deals will be kept, with no organization.',
  )
  await page.reload()
  expect(await firstColumn(page)).not.toContain('Lumen Analytics')
  const contacts = await apiGet<{ name: string; organization_id: number | null }[]>(
    page,
    '/contacts',
  )
  expect(contacts.find((c) => c.name === 'Iris Moreau')?.organization_id).toBeNull()
  const deals = await apiGet<{ name: string; organization_id: number | null }[]>(page, '/deals')
  expect(deals.find((d) => d.name === 'Data warehouse')?.organization_id).toBeNull()
})

test('an organization page shows its contacts and deals', async ({ page }) => {
  await row(page, 'Bluewater Marine').click()
  await expect(page.getByRole('heading', { name: 'Bluewater Marine', level: 1 })).toBeVisible()
  const contacts = page.getByRole('region', { name: 'Contacts' })
  await expect(contacts.getByRole('cell', { name: 'Owen Price' })).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Deals' }).getByRole('cell', { name: 'Second site setup' }),
  ).toBeVisible()
  await contacts.getByRole('cell', { name: 'Owen Price' }).click()
  await expect(page.getByRole('heading', { name: 'Owen Price', level: 1 })).toBeVisible()
})
