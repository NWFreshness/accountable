import { expect, signInAs, test } from './fixtures'
import { dialog, row, save, search } from './helpers'

test('the person who adds and changes an organization is named on its page', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  await dialog(page).getByLabel('Name').fill('Quayside Dental')
  await save(page, 'Add organization')
  await search(page, 'Quayside')
  await row(page, 'Quayside Dental').click()
  const addedBy = page.locator('.added-by')
  await expect(addedBy).toHaveText('Added by Ana Ruiz · Last changed by Ana Ruiz')

  // Ben has no display name, so he is shown by his email.
  await signInAs(page, 'ben')
  await page.reload()
  await page.getByRole('button', { name: 'Edit organization' }).click()
  await dialog(page).getByLabel('Notes').fill('Two clinics')
  await save(page, 'Save')
  await expect(addedBy).toHaveText('Added by Ana Ruiz · Last changed by ben@example.test')
})

test('an activity shows who logged it on the deal, the contact and the dashboard', async ({
  page,
}) => {
  await page.goto('/deals')
  await row(page, 'Branch kiosks').click()
  await page.getByRole('button', { name: 'Log activity' }).click()
  await dialog(page)
    .getByLabel(/What happened/)
    .fill('Called about kiosk sizes')
  await save(page, 'Log activity')
  const entry = page.getByTestId('timeline-entry').filter({ hasText: 'Called about kiosk sizes' })
  await expect(entry).toContainText('· Ana Ruiz')

  await page.getByRole('link', { name: 'Ben Cole' }).click()
  await expect(entry).toContainText('· Ana Ruiz')

  await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
  await expect(
    page
      .getByRole('region', { name: 'Recent activity' })
      .getByRole('row')
      .filter({ hasText: 'Called about kiosk sizes' }),
  ).toContainText('· Ana Ruiz')
})

test('a sample record says it is sample data', async ({ page }) => {
  await page.goto('/organizations')
  await row(page, 'Saltbox Hotels').click()
  await expect(page.locator('.added-by')).toHaveText(
    'Added by Sample data · Last changed by Sample data',
  )
})
