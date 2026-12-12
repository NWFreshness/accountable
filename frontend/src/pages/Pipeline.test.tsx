import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Deal } from '../api'
import { mockFetch, renderWithApp } from '../test-utils'
import { Pipeline } from './Pipeline'

const deal = (d: Partial<Deal>): Deal => ({
  id: 1,
  name: '',
  value: 0,
  probability: 10,
  stage: 'New',
  close_date: null,
  position: 0,
  organization_id: null,
  contact_id: null,
  organization_name: null,
  contact_name: null,
  expected_revenue: 0,
  late: false,
  created_by: null,
  updated_by: null,
  ...d,
})

const deals = [
  deal({
    id: 1,
    name: 'Acme renewal',
    value: 10000,
    probability: 10,
    stage: 'New',
    organization_name: 'Acme Ltd',
    close_date: '2026-03-15',
  }),
  deal({
    id: 2,
    name: 'Bolt upgrade',
    value: 20000,
    probability: 30,
    stage: 'Qualified',
    position: 0,
  }),
  deal({
    id: 3,
    name: 'Crane order',
    value: 40000,
    probability: 30,
    stage: 'Qualified',
    position: 1,
    close_date: '2025-01-05',
    late: true,
  }),
  deal({ id: 4, name: 'Delta win', value: 5000, probability: 100, stage: 'Won' }),
]

const column = (stage: string) => screen.getByRole('region', { name: `${stage} column` })
const cardNames = (stage: string) =>
  within(column(stage))
    .queryAllByTestId('deal-card')
    .map((c) => c.dataset.deal)
const card = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name},`) })

// jsdom has no layout: give columns side by side and cards stacked, so dnd-kit can find where a card goes.
beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const col = this.closest('[data-stage]')
    const left = col ? Array.from(col.parentElement!.children).indexOf(col) * 300 : 0
    const slot = this.closest('.card-slot')
    const top = slot ? 100 + Array.from(slot.parentElement!.children).indexOf(slot) * 120 : 0
    return {
      x: left,
      y: top,
      left,
      top,
      width: 280,
      height: 100,
      right: left + 280,
      bottom: top + 100,
      toJSON: () => ({}),
    } as DOMRect
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Pipeline', () => {
  it('shows each column with its deals and totals, and the open totals', async () => {
    mockFetch({ 'GET /deals': { body: deals } })
    renderWithApp(<Pipeline />)
    expect(await screen.findByTestId('board-value')).toHaveTextContent('$70,000')
    expect(screen.getByTestId('board-expected')).toHaveTextContent('$19,000')
    expect(cardNames('Qualified')).toEqual(['Bolt upgrade', 'Crane order'])
    expect(within(column('Qualified')).getByTestId('column-count')).toHaveTextContent('2 deals')
    expect(within(column('Qualified')).getByTestId('column-value')).toHaveTextContent('$60,000')
    expect(within(column('Won')).getByTestId('column-count')).toHaveTextContent('1 deal')
    expect(within(column('New')).getByText('Acme Ltd')).toBeInTheDocument()
    expect(within(column('Qualified')).getAllByText('No organization')).toHaveLength(2)
    expect(within(column('New')).getByRole('link', { name: 'Acme renewal' })).toHaveAttribute(
      'href',
      '/deals/1',
    )
  })

  it('moves a card to the next column from the keyboard and saves the move', async () => {
    const calls = mockFetch({ 'GET /deals': { body: deals }, 'POST /deals/1/move': { body: {} } })
    renderWithApp(<Pipeline />)
    await screen.findByText('Acme renewal')
    card('Acme renewal').focus()
    await userEvent.keyboard('[Space]')
    await userEvent.keyboard('[ArrowRight]')
    await waitFor(() => expect(cardNames('Qualified')).toContain('Acme renewal'))
    // Moved, it takes the new stage's usual probability.
    expect(within(column('Qualified')).getByTestId('column-count')).toHaveTextContent('3 deals')
    await userEvent.keyboard('[Space]')
    await waitFor(() =>
      expect(calls.find((c) => c.method === 'POST')).toMatchObject({
        path: '/deals/1/move',
        body: { stage: 'Qualified' },
      }),
    )
  })

  it('puts the card back and says so when the move is not saved', async () => {
    mockFetch({
      'GET /deals': { body: deals },
      'POST /deals/1/move': { status: 500, body: { detail: 'Server error' } },
    })
    renderWithApp(<Pipeline />)
    await screen.findByText('Acme renewal')
    card('Acme renewal').focus()
    await userEvent.keyboard('[Space]')
    await userEvent.keyboard('[ArrowRight]')
    await waitFor(() => expect(cardNames('Qualified')).toContain('Acme renewal'))
    await userEvent.keyboard('[Space]')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The move was not saved. The card is back where it was.',
    )
    await waitFor(() => expect(cardNames('New')).toEqual(['Acme renewal']))
    expect(cardNames('Qualified')).toEqual(['Bolt upgrade', 'Crane order'])
  })

  it('leaves the board as it was when a drag is cancelled', async () => {
    const calls = mockFetch({ 'GET /deals': { body: deals } })
    renderWithApp(<Pipeline />)
    await screen.findByText('Acme renewal')
    card('Acme renewal').focus()
    await userEvent.keyboard('[Space]')
    await userEvent.keyboard('[ArrowLeft]') // no column left of New: the card stays
    await userEvent.keyboard('[ArrowRight]')
    await waitFor(() => expect(cardNames('Qualified')).toContain('Acme renewal'))
    await userEvent.keyboard('[Escape]')
    await waitFor(() => expect(cardNames('New')).toEqual(['Acme renewal']))
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
  })

  it('saves nothing when a card is dropped where it was picked up', async () => {
    const calls = mockFetch({ 'GET /deals': { body: deals } })
    renderWithApp(<Pipeline />)
    await screen.findByText('Acme renewal')
    card('Acme renewal').focus()
    await userEvent.keyboard('[Space]')
    await userEvent.keyboard('[Space]')
    expect(cardNames('New')).toEqual(['Acme renewal'])
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
  })

  it('shows a late deal as due in the past, and a dated one as closing', async () => {
    mockFetch({ 'GET /deals': { body: deals } })
    renderWithApp(<Pipeline />)
    await screen.findByText('Crane order')
    const late = within(column('Qualified')).getAllByTestId('deal-card')[1]
    expect(late).toHaveClass('is-late')
    expect(within(late).getByText('Was due Jan 5, 2025')).toBeInTheDocument()
    expect(within(column('New')).getByText(/^Closes Mar 15/)).toBeInTheDocument()
    expect(within(column('Won')).getByText('No close date')).toBeInTheDocument()
  })

  it('opens the add form for the column it was asked from', async () => {
    mockFetch({
      'GET /deals': { body: deals },
      'GET /organizations': { body: [] },
      'GET /contacts': { body: [] },
    })
    renderWithApp(<Pipeline />)
    await screen.findByText('Acme renewal')
    await userEvent.click(within(column('Proposal')).getByRole('button', { name: 'Add deal' }))
    const dialog = screen.getByRole('dialog', { name: 'Add deal to Proposal' })
    expect(within(dialog).getByLabelText(/Stage/)).toHaveValue('Proposal')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})
