import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const menuButton = (page: Page) =>
  page.getByRole('banner').getByRole('button', { name: 'Account menu' })
const html = (page: Page) => page.locator('html')
const DARK_BG = 'rgb(4, 35, 46)'
const LIGHT_BG = 'rgb(240, 244, 245)'

async function choose(page: Page, theme: 'Light' | 'Dark' | 'System') {
  await menuButton(page).click()
  await page.getByRole('menuitemradio', { name: theme }).click()
  await expect(page.getByRole('menu')).toBeHidden()
}

test('with nothing saved the app follows the device, and its changes', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expect(html(page)).toHaveAttribute('data-mode', 'dark')
  await expect(page.locator('body')).toHaveCSS('background-color', DARK_BG)
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(html(page)).not.toHaveAttribute('data-mode')
  await expect(page.locator('body')).toHaveCSS('background-color', LIGHT_BG)
})

test('Dark chosen in the menu stays after a reload, with the device light', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  await choose(page, 'Dark')
  await expect(html(page)).toHaveAttribute('data-mode', 'dark')
  await page.reload()
  await expect(html(page)).toHaveAttribute('data-mode', 'dark')
  await menuButton(page).click()
  await expect(page.getByRole('menuitemradio', { name: 'Dark' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
})

test('Light chosen in the menu stays after a reload, with the device dark', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await choose(page, 'Light')
  await expect(html(page)).not.toHaveAttribute('data-mode')
  await page.reload()
  await expect(html(page)).not.toHaveAttribute('data-mode')
  await expect(page.locator('body')).toHaveCSS('background-color', LIGHT_BG)
})

test('System chosen in the menu follows the device again', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('accountable-mode', 'light'))
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expect(html(page)).not.toHaveAttribute('data-mode')
  await choose(page, 'System')
  await expect(html(page)).toHaveAttribute('data-mode', 'dark')
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(html(page)).not.toHaveAttribute('data-mode')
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

test('a saved value it does not recognise opens in System', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('accountable-mode', 'blue'))
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expect(html(page)).toHaveAttribute('data-mode', 'dark')
  await menuButton(page).click()
  await expect(page.getByRole('menuitemradio', { name: 'System' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
})

test('the menu works from the keyboard', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab')
    if (await menuButton(page).evaluate((el) => el === document.activeElement)) break
  }
  await expect(menuButton(page)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menuitemradio', { name: 'Light' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(html(page)).toHaveAttribute('data-mode', 'dark')
  await expect(page.getByRole('menu')).toBeHidden()
  await page.keyboard.press('Space')
  await expect(page.getByRole('menu')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toBeHidden()
})

test('the menu is on record pages and on a page that does not exist', async ({ page }) => {
  await page.goto('/deals/1')
  await expect(menuButton(page)).toHaveText('AR')
  await page.goto('/no-such-page')
  await expect(page.getByText('This page does not exist.')).toBeVisible()
  await expect(menuButton(page)).toBeVisible()
})

test('in dark mode the expected-revenue shade matches its key swatch', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('accountable-mode', 'dark'))
  await page.goto('/')
  const shade = page.getByRole('img', { name: /^New: .*expected revenue/ }).locator('b')
  // Sea Mist, the same color as the "Expected revenue" swatch in the key, not Midnight
  await expect(shade).toHaveCSS('background-color', 'rgba(205, 216, 219, 0.3)')
})
