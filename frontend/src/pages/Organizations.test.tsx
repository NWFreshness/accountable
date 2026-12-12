import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Organization } from '../api'
import { mockFetch, renderWithApp } from '../test-utils'
import { Organizations } from './Organizations'

afterEach(() => vi.unstubAllGlobals())

const acme: Organization = {
  id: 1,
  name: 'Acme',
  industry: 'Retail',
  website: 'acme.com',
  notes: null,
  contact_count: 2,
  open_deal_count: 1,
  open_value: 48000,
  created_by: null,
  updated_by: null,
}

function renderPage() {
  return renderWithApp(
    <Routes>
      <Route path="/" element={<Organizations />} />
      <Route path="/organizations/:id" element={<p>Organization page</p>} />
    </Routes>,
  )
}

// Waits for the list to load, so the header and empty-state buttons are both there.
const addFromEmptyState = async () =>
  userEvent.click(
    within((await screen.findByText('No organizations yet.')).parentElement!).getByRole('button', {
      name: 'Add organization',
    }),
  )

describe('Organizations', () => {
  it('lists organizations with their counts and open value', async () => {
    mockFetch({ 'GET /organizations': { body: [acme] } })
    renderPage()
    const row = (await screen.findByRole('button', { name: 'Acme' })).closest('tr')!
    expect(within(row).getByText('Retail')).toBeInTheDocument()
    expect(within(row).getByText('acme.com')).toBeInTheDocument()
    expect(within(row).getByText('$48,000')).toBeInTheDocument()
  })

  it('opens an organization from its row', async () => {
    mockFetch({ 'GET /organizations': { body: [acme] } })
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Acme' }))
    expect(await screen.findByText('Organization page')).toBeInTheDocument()
  })

  it('adds an organization and closes the dialog', async () => {
    const calls = mockFetch({
      'GET /organizations': { body: [] },
      'POST /organizations': { status: 201, body: { ...acme, id: 2, name: 'Bolt' } },
    })
    renderPage()
    await addFromEmptyState()
    const dialog = await screen.findByRole('dialog', { name: 'Add organization' })
    await userEvent.type(within(dialog).getByLabelText(/Name/), 'Bolt')
    await userEvent.type(within(dialog).getByLabelText('Website'), 'bolt.io')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add organization' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      name: 'Bolt',
      industry: null,
      website: 'bolt.io',
      notes: null,
    })
  })

  it('edits an organization with its saved values filled in', async () => {
    const calls = mockFetch({
      'GET /organizations': { body: [acme] },
      'PATCH /organizations/1': { body: { ...acme, industry: 'Wholesale' } },
    })
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Acme' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit organization' })
    const industry = within(dialog).getByLabelText('Industry')
    expect(industry).toHaveValue('Retail')
    await userEvent.clear(industry)
    await userEvent.type(industry, 'Wholesale')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(calls.find((c) => c.method === 'PATCH')?.body).toMatchObject({
      name: 'Acme',
      industry: 'Wholesale',
    })
  })

  it('asks for a name before sending anything', async () => {
    const calls = mockFetch({ 'GET /organizations': { body: [] } })
    renderPage()
    await addFromEmptyState()
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add organization' }))
    expect(
      await within(dialog).findByText('Required', { selector: '#f-name-error' }),
    ).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
  })

  it('shows a failed save on the form and keeps the dialog open', async () => {
    mockFetch({
      'GET /organizations': { body: [] },
      'POST /organizations': { status: 500, body: { detail: 'Database is down' } },
    })
    renderPage()
    await addFromEmptyState()
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText(/Name/), 'Bolt')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add organization' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Database is down')
  })

  it('closes the form on cancel without saving', async () => {
    const calls = mockFetch({ 'GET /organizations': { body: [acme] } })
    renderPage()
    await screen.findByRole('button', { name: 'Acme' })
    await userEvent.click(screen.getByRole('button', { name: 'Add organization' }))
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(calls.every((c) => c.method === 'GET')).toBe(true)
  })

  it('asks before deleting an organization', async () => {
    mockFetch({
      'GET /organizations': { body: [acme] },
      'GET /organizations/1/delete-impact': { body: { contacts: 2, deals: 1 } },
    })
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Acme' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Delete Acme?' })
    expect(
      await within(confirm).findByText(
        'Its 2 contacts and 1 deal will be kept, with no organization.',
      ),
    ).toBeInTheDocument()
    await userEvent.click(within(confirm).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })
})
