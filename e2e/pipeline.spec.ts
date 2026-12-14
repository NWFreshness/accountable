import type { Locator, Page } from '@playwright/test'
import { apiGet, expect, test } from './fixtures'
import { dialog, row, save } from './helpers'

const column = (page: Page, stage: string) => page.getByRole('region', { name: `${stage} column` })
// :not(.lifted): skip the copy that follows the pointer during a drag and its drop animation.
const card = (page: Page, name: string) =>
  page.locator(`[data-testid="deal-card"][data-deal="${name}"]:not(.lifted)`)
const order = (col: Locator) =>
  col
    .locator('[data-testid="deal-card"]:not(.lifted)')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-deal')))
const money = (s: string) => Number(s.replace(/[$,]/g, ''))
/** A column's deals in the server's order: what a reload will show once every move has saved. */
const saved = async (page: Page, stage: string) =>
  (await apiGet<{ name: string; stage: string }[]>(page, '/deals'))
    .filter((d) => d.stage === stage)
    .map((d) => d.name)
const isMove = (r: { url(): string }) => r.url().includes('/move')

/** Drag a card with the mouse and drop it above, on, or below a target. */
async function drag(
  page: Page,
  from: Locator,
  to: Locator,
  where: 'above' | 'on' | 'below' = 'on',
) {
  const a = (await from.boundingBox())!
  const b = (await to.boundingBox())!
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(a.x + a.width / 2 + 12, a.y + a.height / 2 + 12, { steps: 4 })
  const y =
    where === 'above' ? b.y + 4 : where === 'below' ? b.y + b.height - 4 : b.y + b.height / 2
  await page.mouse.move(b.x + b.width / 2, y, { steps: 25 })
  await page.mouse.move(b.x + b.width / 2, y + (where === 'above' ? -2 : 2), { steps: 3 })
  await page.mouse.up()
  await expect(page.locator('.card.lifted')).toHaveCount(0)
}

// Tall enough that the whole board fits: a drag near a window edge scrolls the page by an amount
// that depends on timing, so on a busy machine the card would drop away from where the test aims.
test.use({ viewport: { width: 1440, height: 3400 } })

test.beforeEach(async ({ page }) => {
  await page.goto('/pipeline')
  await expect(card(page, 'Data warehouse')).toBeVisible()
})

test('drag a card to another column changes its stage and probability, also in the deals list', async ({
  page,
}) => {
  await drag(page, card(page, 'Service contracts'), card(page, 'Data warehouse'))
  const negotiation = column(page, 'Negotiation')
  await expect(negotiation.getByTestId('column-count')).toHaveText('5 deals')
  await expect(
    negotiation.locator('[data-deal="Service contracts"]').getByTestId('card-probability'),
  ).toHaveText('75%')
  await expect(column(page, 'Qualified').getByTestId('column-count')).toHaveText('3 deals')

  await page.reload()
  await expect(column(page, 'Negotiation').locator('[data-deal="Service contracts"]')).toBeVisible()
  await page.getByRole('link', { name: 'Deals', exact: true }).click()
  await expect(row(page, 'Service contracts')).toContainText('Negotiation')
  await expect(row(page, 'Service contracts')).toContainText('75%')
})

test('a card dropped higher, lower, or in the middle of a column stays there after a reload', async ({
  page,
}) => {
  const proposal = column(page, 'Proposal')
  expect(await order(proposal)).toEqual([
    'Device leasing',
    'Patient portal',
    'E-commerce replatform',
    'Branch kiosks',
  ])

  await drag(page, card(page, 'Branch kiosks'), card(page, 'Device leasing'), 'above')
  await expect
    .poll(() => order(proposal))
    .toEqual(['Branch kiosks', 'Device leasing', 'Patient portal', 'E-commerce replatform'])

  await drag(page, card(page, 'Device leasing'), card(page, 'Patient portal'), 'below')
  await expect
    .poll(() => order(proposal))
    .toEqual(['Branch kiosks', 'Patient portal', 'Device leasing', 'E-commerce replatform'])

  await drag(page, card(page, 'POS rollout'), card(page, 'Device leasing'))
  await expect.poll(() => order(proposal)).toContain('POS rollout')
  const expected = await order(proposal)
  expect(expected.indexOf('POS rollout')).toBeGreaterThan(0)
  expect(expected.indexOf('POS rollout')).toBeLessThan(expected.length - 1)

  await expect.poll(() => saved(page, 'Proposal')).toEqual(expected)
  await page.reload()
  await expect.poll(() => order(column(page, 'Proposal'))).toEqual(expected)
})

test('board and column totals change as soon as the card drops, before the server replies', async ({
  page,
}) => {
  const boardValue = money(await page.getByTestId('board-value').innerText())
  const negotiationValue = money(
    await column(page, 'Negotiation').getByTestId('column-value').innerText(),
  )
  let release!: () => void
  const held = new Promise<void>((r) => (release = r))
  await page.route('**/api/deals/*/move', async (route) => {
    await held
    await route.continue()
  })

  await drag(page, card(page, 'Route optimisation'), card(page, 'Phase 1 rollout')) // Negotiation to Won, $49,000
  await expect(page.getByTestId('board-value')).toHaveText(
    `$${(boardValue - 49000).toLocaleString('en-US')}`,
  )
  await expect(column(page, 'Negotiation').getByTestId('column-value')).toHaveText(
    `$${(negotiationValue - 49000).toLocaleString('en-US')}`,
  )
  const answered = page.waitForResponse(isMove)
  release()
  await answered
  await expect(page.getByTestId('board-value')).toHaveText(
    `$${(boardValue - 49000).toLocaleString('en-US')}`,
  )
})

test('a deal moved to Won makes its main contact a customer', async ({ page }) => {
  await drag(page, card(page, 'Guest Wi-Fi upgrade'), card(page, 'Phase 1 rollout'))
  await expect(column(page, 'Won').locator('[data-deal="Guest Wi-Fi upgrade"]')).toBeVisible()
  await expect
    .poll(
      async () =>
        (await apiGet<{ name: string; status: string }[]>(page, '/contacts')).find(
          (c) => c.name === 'Nina Brooks',
        )?.status,
    )
    .toBe('customer')
})

test('a deal added in a column starts at that stage, at the bottom', async ({ page }) => {
  await column(page, 'Proposal').getByRole('button', { name: 'Add deal' }).click()
  await expect(dialog(page)).toContainText('Add deal to Proposal')
  await expect(dialog(page).getByLabel('Stage')).toHaveValue('Proposal')
  await dialog(page).getByLabel('Name').fill('Library tablets')
  await dialog(page).getByLabel('Value (USD)').fill('22000')
  await save(page, 'Add deal')
  await expect
    .poll(async () => (await order(column(page, 'Proposal'))).at(-1))
    .toBe('Library tablets')
  await expect(card(page, 'Library tablets').getByTestId('card-probability')).toHaveText('50%')
})

test('late cards stand out', async ({ page }) => {
  for (const name of [
    'Multi-site rollout',
    'E-commerce replatform',
    'CAD licences',
    'Second site setup',
  ]) {
    await expect(card(page, name).getByText('Late', { exact: true })).toBeVisible()
  }
  await expect(card(page, 'Data warehouse').getByText('Late', { exact: true })).toHaveCount(0)
})

test('a move the server refuses goes back, with a message', async ({ page, consoleProblems }) => {
  await page.route('**/api/deals/*/move', (route) =>
    route.fulfill({ status: 500, body: '{"detail":"Server error"}' }),
  )
  await drag(page, card(page, 'Brand site rebuild'), card(page, 'Device leasing'))
  await expect(page.getByRole('alert')).toContainText('The move was not saved')
  await expect(column(page, 'New').locator('[data-deal="Brand site rebuild"]')).toBeVisible()
  await expect(column(page, 'New').getByTestId('column-count')).toHaveText('5 deals')
  // The browser logs the refused request; that error is the point of this test.
  consoleProblems.splice(
    0,
    consoleProblems.length,
    ...consoleProblems.filter((p) => !p.includes('status of 500')),
  )
})

test('a card can be moved with the keyboard', async ({ page }) => {
  const slot = page.getByRole('button', { name: /^Document workflow,/ })
  await slot.focus()
  await page.keyboard.press('Space')
  await expect(page.locator('.card.lifted')).toHaveCount(1)
  await page.keyboard.press('ArrowRight')
  await expect(column(page, 'Qualified').locator('[data-deal="Document workflow"]')).toBeVisible()
  await page.keyboard.press('Space')
  await expect(column(page, 'Qualified').getByTestId('column-count')).toHaveText('5 deals')
  await expect.poll(() => saved(page, 'Qualified')).toContain('Document workflow')
  await page.reload()
  await expect(column(page, 'Qualified').locator('[data-deal="Document workflow"]')).toBeVisible()
})

test('a card dropped in the empty space at the bottom of its own column goes to the bottom', async ({
  page,
}) => {
  const proposal = column(page, 'Proposal')
  // Short columns stretch to the tallest one, so there is empty space below the Add deal button.
  const a = (await card(page, 'Device leasing').boundingBox())!
  const b = (await proposal.getByRole('button', { name: 'Add deal' }).boundingBox())!
  const y = Math.min(b.y + b.height + 100, page.viewportSize()!.height - 10)
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(a.x + a.width / 2 + 12, a.y + a.height / 2 + 12, { steps: 4 })
  await page.mouse.move(b.x + b.width / 2, y, { steps: 25 })
  await page.mouse.move(b.x + b.width / 2, y + 2, { steps: 3 })
  await page.mouse.up()
  await expect(page.locator('.card.lifted')).toHaveCount(0)
  await expect
    .poll(() => order(proposal))
    .toEqual(['Patient portal', 'E-commerce replatform', 'Branch kiosks', 'Device leasing'])
  await expect
    .poll(() => saved(page, 'Proposal'))
    .toEqual(['Patient portal', 'E-commerce replatform', 'Branch kiosks', 'Device leasing'])
  await page.reload()
  await expect
    .poll(() => order(column(page, 'Proposal')))
    .toEqual(['Patient portal', 'E-commerce replatform', 'Branch kiosks', 'Device leasing'])
})

test('a second drag made while the first move is saving is kept', async ({ page }) => {
  let release!: () => void
  const held = new Promise<void>((r) => (release = r))
  let first = true
  await page.route('**/api/deals/*/move', async (route) => {
    if (first) {
      first = false
      await held
    }
    await route.continue()
  })
  await drag(page, card(page, 'Service contracts'), card(page, 'Data warehouse')) // Qualified to Negotiation, held

  // Start the second drag, let the first move save while it is in the air, then drop.
  const proposal = column(page, 'Proposal')
  const a = (await card(page, 'Branch kiosks').boundingBox())!
  const b = (await card(page, 'Device leasing').boundingBox())!
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(a.x + a.width / 2 + 12, a.y + a.height / 2 + 12, { steps: 4 })
  await page.mouse.move(b.x + b.width / 2, b.y + 4, { steps: 25 })
  // The first move saves and the board refetches while the second card is still held.
  const answered = page.waitForResponse(isMove)
  const refetched = page.waitForResponse(
    (r) => r.url().endsWith('/api/deals') && r.request().method() === 'GET',
  )
  release()
  await answered
  await refetched
  await expect(page.locator('.card.lifted')).toHaveCount(1)
  await page.mouse.move(b.x + b.width / 2, b.y + 2, { steps: 3 })
  await page.mouse.up()
  await expect(page.locator('.card.lifted')).toHaveCount(0)

  await expect
    .poll(() => order(proposal))
    .toEqual(['Branch kiosks', 'Device leasing', 'Patient portal', 'E-commerce replatform'])
  await expect
    .poll(() => saved(page, 'Proposal'))
    .toEqual(['Branch kiosks', 'Device leasing', 'Patient portal', 'E-commerce replatform'])
  await page.reload()
  await expect
    .poll(() => order(column(page, 'Proposal')))
    .toEqual(['Branch kiosks', 'Device leasing', 'Patient portal', 'E-commerce replatform'])
  await expect(column(page, 'Negotiation').locator('[data-deal="Service contracts"]')).toBeVisible()
})

test('a move refused while another card is held puts its card back, and the held card is saved where the board shows it', async ({
  page,
  consoleProblems,
}) => {
  let refuse!: () => void
  let save!: () => void
  const refused = new Promise<void>((r) => (refuse = r))
  const saving = new Promise<void>((r) => (save = r))
  let calls = 0
  await page.route('**/api/deals/*/move', async (route) => {
    calls += 1
    if (calls === 1) {
      await refused
      return route.fulfill({ status: 500, body: '{"detail":"Server error"}' })
    }
    await saving
    await route.continue()
  })
  await drag(page, card(page, 'Patient portal'), card(page, 'Data warehouse')) // Proposal to Negotiation, will be refused
  const proposal = column(page, 'Proposal')
  await expect
    .poll(() => order(proposal))
    .toEqual(['Device leasing', 'E-commerce replatform', 'Branch kiosks'])

  // Pick up Branch kiosks; while it is held the first move is refused and Patient portal comes back.
  const a = (await card(page, 'Branch kiosks').boundingBox())!
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(a.x + a.width / 2 + 12, a.y + a.height / 2 + 12, { steps: 4 })
  const answered = page.waitForResponse(isMove)
  refuse()
  await answered
  await expect(proposal.locator('[data-deal="Patient portal"]')).toBeVisible()

  const b = (await card(page, 'Patient portal').boundingBox())!
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 25 })
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + 2, { steps: 3 })
  await page.mouse.up()
  await expect(page.locator('.card.lifted')).toHaveCount(0)

  // What the board shows at the drop is what the server saves.
  const shown = await order(proposal)
  expect(shown).toHaveLength(4)
  expect(shown.indexOf('Branch kiosks')).toBeLessThan(3)
  save()
  await expect.poll(() => saved(page, 'Proposal')).toEqual(shown)
  await expect.poll(() => order(proposal)).toEqual(shown)
  consoleProblems.splice(
    0,
    consoleProblems.length,
    ...consoleProblems.filter((p) => !p.includes('status of 500')),
  )
})
