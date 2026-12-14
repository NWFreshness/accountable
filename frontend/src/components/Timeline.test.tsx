import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Activity } from '../api'
import { mockFetch, renderWithApp } from '../test-utils'
import { Timeline } from './Timeline'

afterEach(() => vi.unstubAllGlobals())

const activity = (id: number, more: Partial<Activity> = {}): Activity => ({
  id,
  type: 'note',
  description: `Entry ${id}`,
  happened_at: '2026-12-01T10:00:00',
  follow_up_date: null,
  done: false,
  overdue: false,
  contact_id: 2,
  deal_id: null,
  contact_name: 'Ada Price',
  deal_name: null,
  created_by: 'Ana Ruiz',
  updated_by: 'Ana Ruiz',
  ...more,
})

describe('Timeline', () => {
  it('says so when nothing is logged', () => {
    mockFetch({})
    renderWithApp(<Timeline entries={[]} link={{ contact_id: 2 }} />)
    expect(screen.getByText(/Nothing logged yet/)).toBeInTheDocument()
  })

  it("shows each entry, with its deal on a contact's page", () => {
    mockFetch({})
    renderWithApp(
      <Timeline
        entries={[
          activity(1, { deal_id: 3, deal_name: 'Big deal' }),
          activity(2, { type: 'stage_change', description: 'Moved to Won', created_by: null }),
        ]}
        link={{ contact_id: 2 }}
        showDeal
      />,
    )
    const [first, second] = screen.getAllByTestId('timeline-entry')
    expect(within(first).getByText('Entry 1')).toBeInTheDocument()
    expect(within(first).getByRole('link', { name: 'Big deal' })).toHaveAttribute(
      'href',
      '/deals/3',
    )
    expect(within(first).getByText(/ · Ana Ruiz$/)).toBeInTheDocument()
    // A stage change is a record of the pipeline, so it cannot be edited or deleted.
    expect(within(second).queryByRole('button')).not.toBeInTheDocument()
    expect(within(second).getByText(/ · Sample data$/)).toBeInTheDocument()
  })

  it('ticks off a follow-up, showing it done while it saves', async () => {
    // The save is held open, so the box can be seen while it is pending.
    let finish: () => void = () => {}
    const fetchMock = vi.fn(
      () => new Promise<Response>((resolve) => (finish = () => resolve(new Response('{}')))),
    )
    vi.stubGlobal('fetch', fetchMock)
    renderWithApp(
      <Timeline
        entries={[activity(1, { follow_up_date: '2026-12-05', overdue: true })]}
        link={{ contact_id: 2 }}
      />,
    )
    const box = screen.getByRole('checkbox', { name: /Follow up Dec 5, 2026/ })
    expect(box).not.toBeChecked()
    expect(screen.getByText(/Follow up Dec 5, 2026/).closest('label')).toHaveClass('overdue')
    await userEvent.click(box)
    expect(box).toBeChecked()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/activities/1',
      expect.objectContaining({ method: 'PATCH', body: '{"done":true}' }),
    )
    finish()
    // The entries prop still says not done, so once saved the box shows the record again.
    await waitFor(() => expect(box).not.toBeChecked())
  })

  it('shows a done follow-up as done', () => {
    mockFetch({})
    renderWithApp(
      <Timeline
        entries={[activity(1, { follow_up_date: '2026-12-05', done: true })]}
        link={{ contact_id: 2 }}
      />,
    )
    expect(screen.getByRole('checkbox', { name: /\(done\)/ })).toBeChecked()
  })

  it('logs a new activity on the record', async () => {
    const calls = mockFetch({ 'POST /activities': { status: 201, body: { id: 9 } } })
    renderWithApp(<Timeline entries={[]} link={{ deal_id: 3 }} />)
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }))
    const dialog = await screen.findByRole('dialog', { name: 'Log activity' })
    await userEvent.type(within(dialog).getByLabelText(/What happened/), 'Sent the proposal')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Log activity' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({
      description: 'Sent the proposal',
      deal_id: 3,
    })
  })

  it('edits an activity', async () => {
    const calls = mockFetch({ 'PATCH /activities/1': { body: {} } })
    renderWithApp(<Timeline entries={[activity(1)]} link={{ contact_id: 2 }} />)
    await userEvent.click(screen.getByRole('button', { name: 'Edit activity: Entry 1' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit activity' })
    const description = within(dialog).getByLabelText(/What happened/)
    expect(description).toHaveValue('Entry 1')
    await userEvent.type(description, ' and more')
    await userEvent.click(within(dialog).getByRole('button', { name: /Save/ }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(calls.find((c) => c.method === 'PATCH')?.body).toMatchObject({
      description: 'Entry 1 and more',
    })
  })

  it('deletes an activity after asking', async () => {
    const calls = mockFetch({ 'DELETE /activities/1': { status: 204 } })
    renderWithApp(<Timeline entries={[activity(1)]} link={{ contact_id: 2 }} />)
    await userEvent.click(screen.getByRole('button', { name: 'Delete activity: Entry 1' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Delete this activity?' })
    await userEvent.click(within(confirm).getByRole('button', { name: 'Delete activity' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(calls.some((c) => c.method === 'DELETE' && c.path === '/activities/1')).toBe(true)
  })
})
