import { expect, test } from './fixtures'
import { dialog, row, save } from './helpers'

test('an activity with a follow-up logged on a deal shows on the deal, its contact and the dashboard', async ({
  page,
}) => {
  await page.goto('/deals')
  await row(page, 'Branch kiosks').click()
  await page.getByRole('button', { name: 'Log activity' }).click()
  await dialog(page).getByLabel('Email').check()
  await dialog(page)
    .getByLabel(/What happened/)
    .fill('Sent the kiosk pricing to Ben')
  const followUp = new Date(Date.now() + 2 * 864e5)
  const iso = `${followUp.getFullYear()}-${String(followUp.getMonth() + 1).padStart(2, '0')}-${String(followUp.getDate()).padStart(2, '0')}`
  await dialog(page).getByLabel('Follow up on').fill(iso)
  await save(page, 'Log activity')

  const entries = page.getByTestId('timeline-entry')
  await expect(entries.first()).toContainText('Sent the kiosk pricing to Ben')

  await page.getByRole('link', { name: 'Ben Cole' }).click()
  await expect(entries.first()).toContainText('Sent the kiosk pricing to Ben')
  await expect(entries.first()).toContainText('Branch kiosks')

  await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
  const followUps = page.getByRole('region', { name: 'Follow-ups' })
  await expect(followUps).toContainText('Sent the kiosk pricing to Ben')

  // Marked done, it leaves the dashboard.
  await followUps
    .getByRole('checkbox', { name: 'Mark done: Sent the kiosk pricing to Ben' })
    .click()
  await expect(followUps).not.toContainText('Sent the kiosk pricing to Ben')
  await page.reload()
  await expect(page.getByRole('region', { name: 'Follow-ups' })).not.toContainText(
    'Sent the kiosk pricing to Ben',
  )
})

test('the timeline is newest first, and a stage change adds an entry', async ({ page }) => {
  await page.goto('/deals')
  await row(page, 'Warehouse scanners').click()
  await page.getByRole('button', { name: 'Edit deal' }).click()
  await dialog(page).getByLabel('Stage').selectOption('Proposal')
  await save(page, 'Save')
  const entries = page.getByTestId('timeline-entry')
  await expect(entries.first()).toContainText('Moved from Qualified to Proposal')
  await expect(entries.first().getByRole('button')).toHaveCount(0) // stage changes cannot be edited

  const times = await entries.locator('.meta span:first-child').allInnerTexts()
  const parsed = times.map((t) => Date.parse(t.replace(',', '').replace(/, (\d)/, ' $1')))
  expect(parsed).toEqual([...parsed].sort((a, b) => b - a))
})

test('edit and delete an activity', async ({ page }) => {
  await page.goto('/contacts')
  await row(page, 'Hannah Kim').click()
  const entry = page.getByTestId('timeline-entry').filter({ hasText: 'chamber of commerce' })
  await entry.getByRole('button', { name: /Edit activity/ }).click()
  await dialog(page)
    .getByLabel(/What happened/)
    .fill('Met Hannah at the spring trade fair')
  await save(page, 'Save')
  await expect(page.getByText('Met Hannah at the spring trade fair')).toBeVisible()

  await page.getByRole('button', { name: /Delete activity: Met Hannah/ }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete activity' }).click()
  await expect(page.getByText('Met Hannah at the spring trade fair')).toHaveCount(0)
  await page.reload()
  await expect(page.getByText('Met Hannah at the spring trade fair')).toHaveCount(0)
})
