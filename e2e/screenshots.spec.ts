import { expect, test } from './fixtures'

// Saves the dark-mode change's screenshots (its success criterion 3). Off by default, so
// `npm test` does not rewrite the images: run with SCREENSHOTS=1 npx playwright test screenshots
test.skip(!process.env.SCREENSHOTS, 'set SCREENSHOTS=1 to save screenshots')

const dir = 'docs/changes/dark-mode'

for (const mode of ['light', 'dark']) {
  test(`dashboard and pipeline in ${mode} mode`, async ({ page }) => {
    await page.addInitScript((m) => localStorage.setItem('accountable-mode', m), mode)
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Open pipeline' })).toBeVisible()
    await page.screenshot({ path: `${dir}/dashboard-${mode}.png`, fullPage: true })
    await page.goto('/pipeline')
    await expect(page.getByRole('heading', { name: 'Pipeline', level: 1 })).toBeVisible()
    await page.screenshot({ path: `${dir}/pipeline-${mode}.png` })
  })
}
