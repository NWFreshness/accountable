import { execFileSync } from 'node:child_process'
import { TEST_API_ENV } from '../playwright.config'
import { expect, test } from './fixtures'
import { dialog, row, save } from './helpers'

/** Run the documented reset command against the test database. */
function seed(args: string[], input?: string) {
  return execFileSync('npm', ['run', 'seed', ...args], {
    env: { ...process.env, ...TEST_API_ENV },
    input,
    shell: process.platform === 'win32',
  }).toString()
}

// The prompt names the database the command would reset. Checked before every reset, so a
// command that would reach anything but the test file stops here instead.
const PROMPT = 'This deletes all data in e2e-test.db and restores the sample data. Continue? (y/N)'

test('the reset command brings back the sample data', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  await dialog(page).getByLabel('Name').fill('Temporary Ltd')
  await save(page, 'Add organization')
  await expect(row(page, 'Temporary Ltd')).toBeVisible()

  expect(seed([], 'n\n')).toContain(PROMPT)
  // The documented command, with the flag that skips the question.
  seed(['--', '--yes'])
  await page.reload()
  await expect(row(page, 'Saltbox Hotels')).toBeVisible()
  await expect(row(page, 'Temporary Ltd')).toHaveCount(0)
})

test('without --yes the reset command asks first and changes nothing on "n"', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  await dialog(page).getByLabel('Name').fill('Keep Me Ltd')
  await save(page, 'Add organization')

  const out = seed([], 'n\n')
  expect(out).toContain(PROMPT)
  expect(out).toContain('Nothing changed.')
  await page.reload()
  await expect(row(page, 'Keep Me Ltd')).toBeVisible()
})
