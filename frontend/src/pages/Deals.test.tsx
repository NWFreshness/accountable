import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Deal } from '../api'
import { mockFetch, renderWithApp } from '../test-utils'
import { Deals } from './Deals'

afterEach(() => vi.unstubAllGlobals())

const deal: Deal = {
  id: 3,
  name: 'Big deal',
  value: 48000,
  probability: 25,
  stage: 'Qualified',
  close_date: '2026-11-30',
  position: 0,
  organization_id: 5,
  contact_id: 7,
  organization_name: 'Acme',
  contact_name: 'Ada Price',
  expected_revenue: 12000,
  late: true,
  created_by: null,
  updated_by: null,
}
const orgs = [{ id: 5, name: 'Acme' }]
const contacts = [
  { id: 7, name: 'Ada Price', organization_name: 'Acme' },
  { id: 8, name: 'Ben Hall', organization_name: null },
]

function renderPage() {
  return renderWithApp(
    <Routes>
      <Route path="/" element={<Deals />} />
      <Route path="/deals/:id" element={<p>Deal page</p>} />
    </Routes>,
  )
}

const lists = { 'GET /organizations': { body: orgs }, 'GET /contacts': { body: contacts } }

// Waits for the list to load, so the header and empty-state buttons are both there.
const addFromEmptyState = async () =>
  userEvent.click(
    within((await screen.findByText('No deals yet.')).parentElement!).getByRole('button', {
      name: 'Add deal',
    }),
  )

describe('Deals', () => {
  it('lists deals with value, probability and a late close date', async () => {
    mockFetch({ 'GET /deals': { body: [deal] } })
    renderPage()
    const row = (await screen.findByRole('button', { name: 'Big deal' })).closest('tr')!
    expect(within(row).getByText('$48,000')).toBeInTheDocument()
    expect(within(row).getByText('25%')).toBeInTheDocument()
    expect(within(row).getByText('Nov 30, 2026')).toHaveClass('late-date')
  })

  it('finds a deal by its shown value and late tag', async () => {
    mockFetch({
      'GET /deals': {
        body: [deal, { ...deal, id: 4, name: 'Small deal', value: 900, late: false }],
      },
    })
    renderPage()
    await screen.findByRole('button', { name: 'Big deal' })
    await userEvent.type(screen.getByPlaceholderText('Search deals'), '$48,000')
    expect(screen.queryByRole('button', { name: 'Small deal' })).not.toBeInTheDocument()
    await userEvent.clear(screen.getByPlaceholderText('Search deals'))
    await userEvent.type(screen.getByPlaceholderText('Search deals'), 'late')
    expect(screen.getByRole('button', { name: 'Big deal' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Small deal' })).not.toBeInTheDocument()
  })

  it('sorts by stage in pipeline order, not alphabetically', async () => {
    mockFetch({
      'GET /deals': {
        body: [
          { ...deal, id: 4, name: 'Alpha deal', stage: 'Lost' },
          { ...deal, name: 'Zulu deal', stage: 'Proposal' },
        ],
      },
    })
    renderPage()
    await screen.findByRole('button', { name: 'Alpha deal' })
    await userEvent.click(screen.getByRole('button', { name: 'Stage' }))
    const names = screen
      .getAllByRole('button', { name: /^(Alpha|Zulu) deal$/ })
      .map((b) => b.textContent)
    expect(names).toEqual(['Zulu deal', 'Alpha deal'])
  })

  it('opens a deal from its row', async () => {
    mockFetch({ 'GET /deals': { body: [deal] } })
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Big deal' }))
    expect(await screen.findByText('Deal page')).toBeInTheDocument()
  })

  it('adds a deal, leaving probability to the stage when empty', async () => {
    const calls = mockFetch({
      'GET /deals': { body: [] },
      ...lists,
      'POST /deals': { status: 201, body: deal },
    })
    renderPage()
    await addFromEmptyState()
    const dialog = await screen.findByRole('dialog', { name: 'Add deal' })
    const probability = within(dialog).getByLabelText(/Probability/)
    expect(probability).toHaveAttribute('placeholder', '10 for New')
    await userEvent.selectOptions(within(dialog).getByLabelText(/Stage/), 'Proposal')
    expect(probability).toHaveAttribute('placeholder', '50 for Proposal')

    await userEvent.type(within(dialog).getByLabelText(/Name/), 'New deal')
    await userEvent.type(within(dialog).getByLabelText(/Value/), '5000')
    await within(dialog).findByRole('option', { name: 'Ada Price, Acme' })
    await userEvent.selectOptions(within(dialog).getByLabelText('Main contact'), 'Ben Hall')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add deal' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      name: 'New deal',
      stage: 'Proposal',
      value: 5000,
      close_date: null,
      organization_id: null,
      contact_id: 8,
    })
  })

  it('edits a deal, warning that a new stage resets the probability', async () => {
    const calls = mockFetch({
      'GET /deals': { body: [deal] },
      ...lists,
      'PATCH /deals/3': { body: deal },
    })
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Big deal' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit deal' })
    await within(dialog).findByRole('option', { name: 'Acme' })
    expect(within(dialog).getByLabelText('Organization')).toHaveValue('5')
    expect(within(dialog).getByLabelText('Main contact')).toHaveValue('7')
    expect(within(dialog).getByLabelText('Close date')).toHaveValue('2026-11-30')
    expect(within(dialog).queryByText(/sets the probability/)).not.toBeInTheDocument()

    await userEvent.selectOptions(within(dialog).getByLabelText(/Stage/), 'Negotiation')
    expect(
      within(dialog).getByText(
        'Moving to Negotiation sets the probability to 75%, unless you change it here.',
      ),
    ).toBeInTheDocument()
    const probability = within(dialog).getByLabelText(/Probability/)
    await userEvent.clear(probability)
    await userEvent.type(probability, '60')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({
      name: 'Big deal',
      stage: 'Negotiation',
      value: 48000,
      probability: 60,
      close_date: '2026-11-30',
      organization_id: 5,
      contact_id: 7,
    })
  })

  it('asks for a name and value before sending anything', async () => {
    const calls = mockFetch({ 'GET /deals': { body: [] }, ...lists })
    renderPage()
    await addFromEmptyState()
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add deal' }))
    expect(
      await within(dialog).findByText('Required', { selector: '#f-name-error' }),
    ).toBeInTheDocument()
    expect(within(dialog).getByText('Required', { selector: '#f-value-error' })).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
  })

  it('shows a server range error next to the probability', async () => {
    mockFetch({
      'GET /deals': { body: [] },
      ...lists,
      'POST /deals': {
        status: 422,
        body: {
          detail: [
            {
              loc: ['body', 'probability'],
              msg: 'too big',
              type: 'less_than_equal',
              ctx: { le: 100 },
            },
          ],
        },
      },
    })
    renderPage()
    await addFromEmptyState()
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText(/Name/), 'New deal')
    await userEvent.type(within(dialog).getByLabelText(/Value/), '10')
    await userEvent.type(within(dialog).getByLabelText(/Probability/), '150')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add deal' }))
    expect(
      await within(dialog).findByText('Must be 100 or less', { selector: '#f-probability-error' }),
    ).toBeInTheDocument()
  })

  it('deletes a deal after asking', async () => {
    const calls = mockFetch({
      'GET /deals': { body: [deal] },
      'GET /deals/3/delete-impact': { body: { activities: 2 } },
      'DELETE /deals/3': { status: 204 },
    })
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Big deal' }))
    expect(await screen.findByText('Its 2 activities will be deleted.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Delete deal' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(calls.some((c) => c.method === 'DELETE' && c.path === '/deals/3')).toBe(true)
  })
})
