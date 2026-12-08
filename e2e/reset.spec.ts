import { execFileSync } from 'node:child_process'
import { TEST_DB } from '../playwright.config'
import { expect, test } from './fixtures'
import { dialog, row, save } from './helpers'

test('the reset command brings back the sample data', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  await dialog(page).getByLabel('Name').fill('Temporary Ltd')
  await save(page, 'Add organization')
  await expect(row(page, 'Temporary Ltd')).toBeVisible()

  // The documented command, with the flag that skips the question.
  execFileSync('npm', ['run', 'seed', '--', '--yes'], {
    env: { ...process.env, ACCOUNTABLE_DB: TEST_DB },
    stdio: 'pipe',
    shell: process.platform === 'win32',
  })
  await page.reload()
  await expect(row(page, 'Saltbox Hotels')).toBeVisible()
  await expect(row(page, 'Temporary Ltd')).toHaveCount(0)
})

test('without --yes the reset command asks first and changes nothing on "n"', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  await dialog(page).getByLabel('Name').fill('Keep Me Ltd')
  await save(page, 'Add organization')

  const out = execFileSync('npm', ['run', 'seed'], {
    env: { ...process.env, ACCOUNTABLE_DB: TEST_DB },
    input: 'n\n',
    shell: process.platform === 'win32',
  }).toString()
  expect(out).toContain('This deletes all data and restores the sample data. Continue? (y/N)')
  expect(out).toContain('Nothing changed.')
  await page.reload()
  await expect(row(page, 'Keep Me Ltd')).toBeVisible()
})
