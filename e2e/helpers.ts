import type { Page } from '@playwright/test'
import { expect } from './fixtures'

export function rows(page: Page) {
  return page.locator('table.data tbody tr')
}

export function row(page: Page, name: string) {
  return rows(page).filter({ has: page.getByText(name, { exact: true }) })
}

/** The first-column text of every row, in order. */
export async function firstColumn(page: Page) {
  return rows(page).locator('td:first-child').allInnerTexts()
}

export async function search(page: Page, text: string) {
  await page.getByRole('searchbox').fill(text)
}

export function dialog(page: Page) {
  return page.getByRole('dialog')
}

export async function save(page: Page, button: string) {
  await dialog(page).getByRole('button', { name: button }).click()
  await expect(dialog(page)).toBeHidden()
}

export async function confirmDelete(page: Page, kind: string, expectedText: string) {
  const alert = page.getByRole('alertdialog')
  await expect(alert).toContainText(expectedText)
  await alert.getByRole('button', { name: `Delete ${kind}` }).click()
  await expect(alert).toBeHidden()
}

export async function isSortedBy(page: Page, heading: string, column: number) {
  await page.getByRole('button', { name: heading, exact: true }).click()
  const first = await rows(page).locator(`td:nth-child(${column})`).allInnerTexts()
  await page.getByRole('button', { name: heading, exact: true }).click()
  const second = await rows(page).locator(`td:nth-child(${column})`).allInnerTexts()
  return { first, second }
}
