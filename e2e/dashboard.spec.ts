import { apiGet, expect, test } from './fixtures'
import { dialog, row, save } from './helpers'

type Dash = {
  open_pipeline: { value: number }
  expected_revenue: number
  won_12_months: { value: number; count: number }
  follow_ups: { description: string }[]
}
const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US')

test('the dashboard figures match the data', async ({ page }) => {
  await page.goto('/')
  const dash = await apiGet<Dash>(page, '/dashboard')
  await expect(page.getByTestId('revenue-won')).toHaveText(money(dash.won_12_months.value))
  await expect(page.getByTestId('deals-won')).toHaveText(String(dash.won_12_months.count))
  await expect(page.getByTestId('expected-revenue')).toHaveText(money(dash.expected_revenue))
  await expect(page.getByTestId('open-pipeline')).toHaveText(money(dash.open_pipeline.value))
  // The API's figures agree with the deals themselves.
  const deals = await apiGet<{ stage: string; value: number; expected_revenue: number }[]>(
    page,
    '/deals',
  )
  const open = deals.filter((d) => !['Won', 'Lost'].includes(d.stage))
  expect(dash.open_pipeline.value).toBe(open.reduce((s, d) => s + d.value, 0))
  expect(dash.expected_revenue).toBeCloseTo(open.reduce((s, d) => s + d.expected_revenue, 0))

  // Charts and the pipeline visual are drawn.
  await expect(page.getByRole('img', { name: /^Line chart of revenue won/ })).toBeVisible()
  await expect(page.getByRole('img', { name: /^Bar chart of deals won/ })).toBeVisible()
  await expect(page.locator('.recharts-area-curve')).toHaveCount(1)
  await expect(page.locator('.recharts-bar-rectangle')).not.toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Sales funnel' }).getByRole('img')).toHaveCount(5)

  const followUps = page.getByRole('region', { name: 'Follow-ups' })
  await expect(followUps.locator('tr.over')).toHaveCount(3)
  await expect(followUps.locator('tbody tr')).toHaveCount(dash.follow_ups.length)
  await expect(
    page.getByRole('region', { name: 'Recent activity' }).locator('tbody tr'),
  ).toHaveCount(10)
})

test('the dashboard reflects a deal marked won and a new follow-up', async ({ page }) => {
  await page.goto('/')
  const before = await apiGet<Dash>(page, '/dashboard')

  await page.getByRole('link', { name: 'Deals', exact: true }).click()
  await row(page, 'Route optimisation')
    .getByRole('button', { name: 'Edit Route optimisation' })
    .click()
  await dialog(page).getByLabel('Stage').selectOption('Won')
  await save(page, 'Save')

  await row(page, 'Route optimisation').click()
  await page.getByRole('button', { name: 'Log activity' }).click()
  await dialog(page)
    .getByLabel(/What happened/)
    .fill('Book the kickoff meeting with Raj')
  const d = new Date()
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  await dialog(page).getByLabel('Follow up on').fill(today)
  await save(page, 'Log activity')

  await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
  await expect(page.getByTestId('revenue-won')).toHaveText(
    money(before.won_12_months.value + 49000),
  )
  await expect(page.getByTestId('deals-won')).toHaveText(String(before.won_12_months.count + 1))
  await expect(page.getByTestId('open-pipeline')).toHaveText(
    money(before.open_pipeline.value - 49000),
  )
  await expect(page.getByRole('region', { name: 'Follow-ups' })).toContainText(
    'Book the kickoff meeting with Raj',
  )
  await expect(page.getByRole('region', { name: 'Recent activity' })).toContainText(
    'Moved from Negotiation to Won',
  )
})
