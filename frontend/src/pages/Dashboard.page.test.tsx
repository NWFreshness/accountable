import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Activity, Dashboard as Data } from '../api'
import { mockFetch, renderWithApp } from '../test-utils'
import { Dashboard } from './Dashboard'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const activity = (a: Partial<Activity>): Activity => ({
  id: 1,
  type: 'note',
  description: '',
  happened_at: '2026-01-10T10:00:00',
  follow_up_date: null,
  done: false,
  overdue: false,
  contact_id: null,
  deal_id: null,
  contact_name: null,
  deal_name: null,
  created_by: null,
  updated_by: null,
  ...a,
})

const months = [
  '2025-02',
  '2025-03',
  '2025-04',
  '2025-05',
  '2025-06',
  '2025-07',
  '2025-08',
  '2025-09',
  '2025-10',
  '2025-11',
  '2025-12',
  '2026-01',
]

const data: Data = {
  today: '2026-01-15',
  open_pipeline: { value: 150000, count: 3 },
  expected_revenue: 61000,
  won_12_months: { value: 90000, count: 4 },
  months: months.map((month, i) => ({
    month,
    revenue: month === '2025-07' ? 50000 : i % 3 ? 10000 : 0,
    deals: i % 3 ? 1 : 0,
  })),
  stages: [
    { stage: 'New', count: 1, value: 20000, expected_revenue: 2000 },
    { stage: 'Qualified', count: 2, value: 130000, expected_revenue: 59000 },
  ],
  funnel: [
    { stage: 'New', value: 300000 },
    { stage: 'Won', value: 90000 },
  ],
  follow_ups: [
    activity({
      id: 11,
      description: 'Call back about price',
      follow_up_date: '2026-01-12',
      overdue: true,
      deal_id: 4,
      deal_name: 'Acme renewal',
    }),
    activity({
      id: 12,
      description: 'Send the contract',
      follow_up_date: '2026-01-16',
      contact_id: 7,
      contact_name: 'Ada Price',
    }),
  ],
  recent_activity: [
    activity({
      id: 21,
      type: 'call',
      description: 'Talked to Ada',
      contact_id: 7,
      contact_name: 'Ada Price',
      created_by: 'Ana Ruiz',
    }),
    activity({ id: 22, description: 'Sample note' }),
  ],
}

describe('Dashboard', () => {
  it('shows the headline figures and names the best month', async () => {
    mockFetch({ 'GET /dashboard': { body: data } })
    renderWithApp(<Dashboard />)
    expect(await screen.findByTestId('revenue-won')).toHaveTextContent('$90,000')
    expect(screen.getByTestId('deals-won')).toHaveTextContent('4')
    expect(screen.getByTestId('expected-revenue')).toHaveTextContent('$61,000')
    expect(screen.getByText('July was the best month of the last twelve.')).toBeInTheDocument()
    expect(
      screen.getByRole('img', {
        name: /^Line chart of revenue won by month\. Feb \$0, Mar \$10,000/,
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('img', { name: /^Bar chart of deals won by month\. Feb 0, Mar 1/ }),
    ).toBeInTheDocument()
  })

  it('says when no deal was won in the last twelve months', async () => {
    mockFetch({
      'GET /dashboard': {
        body: { ...data, months: months.map((month) => ({ month, revenue: 0, deals: 0 })) },
      },
    })
    renderWithApp(<Dashboard />)
    expect(
      await screen.findByText('No deals won in the last twelve months yet.'),
    ).toBeInTheDocument()
  })

  it('shows the open pipeline by stage and the funnel', async () => {
    mockFetch({ 'GET /dashboard': { body: data } })
    renderWithApp(<Dashboard />)
    expect(await screen.findByTestId('open-pipeline')).toHaveTextContent('$150,000')
    const open = screen.getByRole('region', { name: 'Open pipeline' })
    expect(within(open).getByText('2 deals')).toBeInTheDocument()
    expect(
      within(open).getByRole('img', { name: 'Qualified: $130,000, expected revenue $59,000' }),
    ).toBeInTheDocument()
    const funnel = screen.getByRole('region', { name: 'Sales funnel' })
    expect(within(funnel).getByRole('img', { name: 'Won: $90,000' })).toBeInTheDocument()
    expect(within(funnel).getByText('$300k')).toBeInTheDocument()
  })

  it('lists follow-ups with how late or how soon each is, linked to its record', async () => {
    mockFetch({ 'GET /dashboard': { body: data } })
    renderWithApp(<Dashboard />)
    const panel = await screen.findByRole('region', { name: 'Follow-ups' })
    expect(within(panel).getByText('1 overdue')).toBeInTheDocument()
    expect(within(panel).getByText(/1 due in the next 7 days/)).toBeInTheDocument()
    const late = within(panel).getByText('Call back about price').closest('tr')!
    expect(within(late).getByText('3 days late')).toBeInTheDocument()
    expect(within(late).getByRole('link', { name: 'Acme renewal' })).toHaveAttribute(
      'href',
      '/deals/4',
    )
    const soon = within(panel).getByText('Send the contract').closest('tr')!
    expect(within(soon).getByText('Tomorrow')).toBeInTheDocument()
    expect(within(soon).getByRole('link', { name: 'Ada Price' })).toHaveAttribute(
      'href',
      '/contacts/7',
    )
  })

  it('marks a follow-up done', async () => {
    const calls = mockFetch({
      'GET /dashboard': { body: data },
      'PATCH /activities/12': { body: {} },
    })
    renderWithApp(<Dashboard />)
    await userEvent.click(
      await screen.findByRole('checkbox', { name: 'Mark done: Send the contract' }),
    )
    await waitFor(() =>
      expect(calls).toContainEqual({
        method: 'PATCH',
        path: '/activities/12',
        body: { done: true },
      }),
    )
  })

  it('shows recent activity linked to its record, with who added it', async () => {
    mockFetch({ 'GET /dashboard': { body: data } })
    renderWithApp(<Dashboard />)
    const panel = await screen.findByRole('region', { name: 'Recent activity' })
    const row = within(panel).getByText('Talked to Ada').closest('tr')!
    expect(within(row).getByRole('link', { name: 'Ada Price' })).toHaveAttribute(
      'href',
      '/contacts/7',
    )
    expect(within(row).getByText(/· Ana Ruiz$/)).toBeInTheDocument()
    const sample = within(panel).getByText('Sample note').closest('tr')!
    expect(within(sample).getByText(/· Sample data$/)).toBeInTheDocument()
  })

  it('says when there is nothing to follow up and nothing has happened', async () => {
    mockFetch({ 'GET /dashboard': { body: { ...data, follow_ups: [], recent_activity: [] } } })
    renderWithApp(<Dashboard />)
    expect(
      await screen.findByText(
        'Nothing to follow up. Add a follow-up date when you log an activity.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('Nothing has happened yet.')).toBeInTheDocument()
    expect(screen.queryByText(/overdue/)).not.toBeInTheDocument()
  })

  it('labels each month that won revenue on the line chart', async () => {
    // jsdom has no layout: give the charts a size so they draw.
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(350)
    mockFetch({ 'GET /dashboard': { body: data } })
    renderWithApp(<Dashboard />)
    const chart = await screen.findByRole('img', { name: /^Line chart/ })
    await waitFor(() => expect(within(chart).getAllByText('$10k')).toHaveLength(7))
    expect(within(chart).getByText('$50k')).toBeInTheDocument()
    expect(within(chart).getAllByText('$0')).toHaveLength(1) // the axis only: months with nothing won get no label
  })
})
