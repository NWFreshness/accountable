import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Navigate, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Activity, ContactDetail, Deal, DealDetail, OrganizationDetail } from '../api'
import { mockFetch, renderWithApp } from '../test-utils'
import { ContactPage, DealPage, OrganizationPage } from './records'

afterEach(() => vi.unstubAllGlobals())

/** Open a record page at its URL, with the list pages it links back to. */
function renderAt(path: string) {
  return renderWithApp(
    <Routes>
      <Route path="/" element={<Navigate to={path} />} />
      <Route path="/organizations/:id" element={<OrganizationPage />} />
      <Route path="/contacts/:id" element={<ContactPage />} />
      <Route path="/deals/:id" element={<DealPage />} />
      <Route path="/organizations" element={<p>Organizations list</p>} />
      <Route path="/contacts" element={<p>Contacts list</p>} />
      <Route path="/deals" element={<p>Deals list</p>} />
    </Routes>,
  )
}

const deal: Deal = {
  id: 4,
  name: 'Acme renewal',
  value: 48000,
  probability: 60,
  stage: 'Proposal',
  close_date: '2026-03-15',
  position: 0,
  organization_id: 2,
  contact_id: 7,
  organization_name: 'Acme Ltd',
  contact_name: 'Ada Price',
  expected_revenue: 28800,
  late: true,
  created_by: 'Ana Ruiz',
  updated_by: 'Ben Ode',
}

const note: Activity = {
  id: 9,
  type: 'note',
  description: 'Sent the proposal',
  happened_at: '2026-01-10T10:00:00',
  follow_up_date: null,
  done: false,
  overdue: false,
  contact_id: 7,
  deal_id: 4,
  contact_name: 'Ada Price',
  deal_name: 'Acme renewal',
  created_by: 'Ana Ruiz',
  updated_by: 'Ana Ruiz',
}

describe('DealPage', () => {
  const detail: DealDetail = { ...deal, timeline: [note] }

  it('shows the deal, its figures, its links and its timeline', async () => {
    mockFetch({ 'GET /deals/4': { body: detail } })
    renderAt('/deals/4')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Acme renewal' }),
    ).toBeInTheDocument()
    expect(screen.getByText('$48,000')).toBeInTheDocument()
    expect(screen.getByText('60%')).toBeInTheDocument()
    expect(screen.getByText('$28,800')).toBeInTheDocument()
    expect(screen.getByText('Mar 15, 2026')).toHaveClass('late-date')
    expect(screen.getByRole('link', { name: 'Acme Ltd' })).toHaveAttribute(
      'href',
      '/organizations/2',
    )
    expect(screen.getByRole('link', { name: 'Ada Price' })).toHaveAttribute('href', '/contacts/7')
    expect(screen.getByText('Sent the proposal')).toBeInTheDocument()
    expect(screen.getByText('Added by Ana Ruiz · Last changed by Ben Ode')).toBeInTheDocument()
    expect(screen.getByText(/ · Ana Ruiz$/)).toBeInTheDocument()
  })

  it('says "Not set" for empty facts', async () => {
    mockFetch({
      'GET /deals/4': {
        body: {
          ...detail,
          close_date: null,
          organization_id: null,
          contact_id: null,
          late: false,
          timeline: [],
        },
      },
    })
    renderAt('/deals/4')
    await screen.findByRole('heading', { level: 1, name: 'Acme renewal' })
    expect(screen.getAllByText('Not set')).toHaveLength(3)
  })

  it('says the deal does not exist when the server has none', async () => {
    mockFetch({})
    renderAt('/deals/4')
    expect(
      await screen.findByText('This deal does not exist. It may have been deleted.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to deals' })).toHaveAttribute('href', '/deals')
  })

  it('opens the edit form filled with the deal, and closes it on cancel', async () => {
    mockFetch({
      'GET /deals/4': { body: detail },
      'GET /organizations': { body: [] },
      'GET /contacts': { body: [] },
    })
    renderAt('/deals/4')
    await userEvent.click(await screen.findByRole('button', { name: 'Edit deal' }))
    const dialog = screen.getByRole('dialog', { name: 'Edit deal' })
    expect(within(dialog).getByLabelText(/Name/)).toHaveValue('Acme renewal')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('goes back to the deal list once the deal is deleted', async () => {
    const calls = mockFetch({
      'GET /deals/4': { body: detail },
      'GET /deals/4/delete-impact': { body: { activities: 1 } },
      'DELETE /deals/4': { status: 204 },
    })
    renderAt('/deals/4')
    await userEvent.click(await screen.findByRole('button', { name: 'Delete deal' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Delete Acme renewal?' })
    await userEvent.click(within(confirm).getByRole('button', { name: 'Delete deal' }))
    expect(await screen.findByText('Deals list')).toBeInTheDocument()
    expect(calls.map((c) => `${c.method} ${c.path}`)).toContain('DELETE /deals/4')
  })
})

describe('ContactPage', () => {
  const contact: ContactDetail = {
    id: 7,
    name: 'Ada Price',
    email: 'ada@acme.test',
    phone: '555 0100',
    job_title: 'Buyer',
    status: 'customer',
    organization_id: 2,
    organization_name: 'Acme Ltd',
    created_by: null,
    updated_by: null,
    deals: [deal],
    timeline: [note],
  }

  it('shows the contact, their deals and their timeline', async () => {
    mockFetch({ 'GET /contacts/7': { body: contact } })
    renderAt('/contacts/7')
    expect(await screen.findByRole('heading', { level: 1, name: 'Ada Price' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Acme Ltd' })).toHaveAttribute(
      'href',
      '/organizations/2',
    )
    expect(screen.getByRole('link', { name: 'ada@acme.test' })).toHaveAttribute(
      'href',
      'mailto:ada@acme.test',
    )
    expect(screen.getByText('555 0100')).toBeInTheDocument()
    const deals = screen.getByRole('region', { name: 'Deals as main contact' })
    expect(within(deals).getByRole('link', { name: 'Acme renewal' })).toHaveAttribute(
      'href',
      '/deals/4',
    )
    expect(within(deals).getByText('$48,000')).toBeInTheDocument()
    expect(screen.getByText('Sent the proposal')).toBeInTheDocument()
    expect(
      screen.getByText('Added by Sample data · Last changed by Sample data'),
    ).toBeInTheDocument()
    expect(screen.getByText(/ · Ana Ruiz$/)).toBeInTheDocument()
  })

  it('says when the contact is main contact on no deals', async () => {
    mockFetch({
      'GET /contacts/7': {
        body: { ...contact, email: null, phone: null, organization_id: null, deals: [] },
      },
    })
    renderAt('/contacts/7')
    expect(await screen.findByText('None yet.')).toBeInTheDocument()
    expect(screen.getAllByText('Not set')).toHaveLength(3)
  })

  it('says the contact does not exist when the server has none', async () => {
    mockFetch({})
    renderAt('/contacts/7')
    expect(
      await screen.findByText('This contact does not exist. It may have been deleted.'),
    ).toBeInTheDocument()
  })
})

describe('OrganizationPage', () => {
  const org: OrganizationDetail = {
    id: 2,
    name: 'Acme Ltd',
    website: 'acme.test',
    industry: 'Manufacturing',
    notes: null,
    contacts: [
      {
        id: 7,
        name: 'Ada Price',
        email: 'ada@acme.test',
        phone: null,
        job_title: 'Buyer',
        status: 'customer',
        organization_id: 2,
        organization_name: 'Acme Ltd',
        created_by: null,
        updated_by: null,
      },
    ],
    deals: [deal],
    created_by: 'Ana Ruiz',
    updated_by: 'ben@example.test',
  }

  it('shows the organization with a link to its website', async () => {
    mockFetch({ 'GET /organizations/2': { body: org } })
    renderAt('/organizations/2')
    expect(await screen.findByRole('heading', { level: 1, name: 'Acme Ltd' })).toBeInTheDocument()
    expect(screen.getByText('Manufacturing')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'acme.test' })).toHaveAttribute(
      'href',
      'https://acme.test',
    )
    expect(screen.getByText('Not set')).toBeInTheDocument()
    expect(
      screen.getByText('Added by Ana Ruiz · Last changed by ben@example.test'),
    ).toBeInTheDocument()
  })

  it('keeps a website that already has its scheme', async () => {
    mockFetch({ 'GET /organizations/2': { body: { ...org, website: 'http://acme.test' } } })
    renderAt('/organizations/2')
    expect(await screen.findByRole('link', { name: 'http://acme.test' })).toHaveAttribute(
      'href',
      'http://acme.test',
    )
  })

  it('opens a contact or a deal from its tables', async () => {
    mockFetch({
      'GET /organizations/2': { body: org },
      'GET /contacts/7': { body: { ...org.contacts[0], deals: [], timeline: [] } },
    })
    renderAt('/organizations/2')
    const contacts = await screen.findByRole('region', { name: 'Contacts' })
    await userEvent.click(within(contacts).getByText('Ada Price'))
    expect(await screen.findByRole('heading', { level: 1, name: 'Ada Price' })).toBeInTheDocument()
  })

  it('opens a deal from its table', async () => {
    mockFetch({
      'GET /organizations/2': { body: org },
      'GET /deals/4': { body: { ...deal, timeline: [] } },
    })
    renderAt('/organizations/2')
    const deals = await screen.findByRole('region', { name: 'Deals' })
    await userEvent.click(within(deals).getByText('Acme renewal'))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Acme renewal' }),
    ).toBeInTheDocument()
  })

  it('says the organization does not exist when the server has none', async () => {
    mockFetch({})
    renderAt('/organizations/2')
    expect(
      await screen.findByText('This organization does not exist. It may have been deleted.'),
    ).toBeInTheDocument()
  })
})
