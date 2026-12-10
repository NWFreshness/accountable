import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const toggle = (page: Page) => page.getByRole('banner').getByRole('button', { name: /^Switch to/ })
const html = (page: Page) => page.locator('html')

test('a fresh browser opens in light mode', async ({ page }) => {
  await page.goto('/')
  await expect(toggle(page)).toHaveAccessibleName('Switch to dark mode')
  await expect(html(page)).not.toHaveAttribute('data-mode')
})

test('the toggle switches to dark mode, which stays on after a reload, and back', async ({
  page,
}) => {
  await page.goto('/')
  await toggle(page).click()
  await expect(html(page)).toHaveAttribute('data-mode', 'dark')
  await expect(toggle(page)).toHaveAccessibleName('Switch to light mode')
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(4, 35, 46)')

  await page.reload()
  await expect(html(page)).toHaveAttribute('data-mode', 'dark')
  await expect(toggle(page)).toHaveAccessibleName('Switch to light mode')

  await toggle(page).click()
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(240, 244, 245)')
  await page.reload()
  await expect(html(page)).not.toHaveAttribute('data-mode')
  await expect(toggle(page)).toHaveAccessibleName('Switch to dark mode')
})

test('a saved dark mode is on before the app appears, so it never flashes light', async ({
  page,
}) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('accountable-mode', 'dark'))
  // Record the mode at the moment the app's empty #root is parsed, before any app code runs.
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.getElementById('root')) return
      ;(window as unknown as { modeAtRoot: string }).modeAtRoot =
        document.documentElement.dataset.mode ?? 'light'
      observer.disconnect()
    }).observe(document, { childList: true, subtree: true })
  })
  await page.reload()
  expect(await page.evaluate(() => (window as unknown as { modeAtRoot: string }).modeAtRoot)).toBe(
    'dark',
  )
})

test('the toggle works from the keyboard', async ({ page }) => {
  await page.goto('/')
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab')
    if (await toggle(page).evaluate((el) => el === document.activeElement)) break
  }
  await expect(toggle(page)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(html(page)).toHaveAttribute('data-mode', 'dark')
  await page.keyboard.press('Space')
  await expect(html(page)).not.toHaveAttribute('data-mode')
})

test('the toggle is on record pages and on a page that does not exist', async ({ page }) => {
  await page.goto('/deals/1')
  await expect(toggle(page)).toBeVisible()
  await page.goto('/no-such-page')
  await expect(page.getByText('This page does not exist.')).toBeVisible()
  await expect(toggle(page)).toBeVisible()
})

test('a saved value it does not recognise opens in light mode', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('accountable-mode', 'blue'))
  await page.reload()
  await expect(html(page)).not.toHaveAttribute('data-mode')
  await expect(toggle(page)).toHaveAccessibleName('Switch to dark mode')
})

test('in dark mode the expected-revenue shade matches its key swatch', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('accountable-mode', 'dark'))
  await page.goto('/')
  const shade = page.getByRole('img', { name: /^New: .*expected revenue/ }).locator('b')
  // Sea Mist, the same color as the "Expected revenue" swatch in the key, not Midnight
  await expect(shade).toHaveCSS('background-color', 'rgba(205, 216, 219, 0.3)')
})
