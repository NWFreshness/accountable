import { expect, test } from './fixtures'

test('the app opens on the dashboard with sample data on every section', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()

  for (const [tab, heading] of [
    ['Organizations', 'Organizations'],
    ['Contacts', 'Contacts'],
    ['Deals', 'Deals'],
  ]) {
    await page
      .getByRole('navigation', { name: 'Sections' })
      .getByRole('link', { name: tab })
      .click()
    await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible()
    await expect(page.locator('table.data tbody tr').first()).toBeVisible()
    expect(await page.locator('table.data tbody tr').count()).toBeGreaterThan(10)
  }

  await page.getByRole('link', { name: 'Pipeline' }).click()
  await expect(page.getByRole('heading', { name: 'Pipeline', level: 1 })).toBeVisible()
})
