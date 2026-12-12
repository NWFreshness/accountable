import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Contact } from '../api'
import { mockFetch, renderWithApp } from '../test-utils'
import { Contacts } from './Contacts'

afterEach(() => vi.unstubAllGlobals())

const contact = (
  id: number,
  name: string,
  status: Contact['status'],
  more: Partial<Contact> = {},
): Contact => ({
  id,
  name,
  status,
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  created_by: null,
  updated_by: null,
  ...more,
})

const ada = contact(1, 'Ada Price', 'lead', {
  organization_id: 5,
  organization_name: 'Acme',
  job_title: 'CTO',
  email: 'ada@acme.com',
})
const ben = contact(2, 'Ben Hall', 'customer')
const orgs = [
  { id: 5, name: 'Acme' },
  { id: 6, name: 'Bolt' },
]

function renderPage() {
  return renderWithApp(
    <Routes>
      <Route path="/" element={<Contacts />} />
      <Route path="/contacts/:id" element={<p>Contact page</p>} />
    </Routes>,
  )
}

const rowNames = () =>
  screen.queryAllByRole('button', { name: /^(Ada Price|Ben Hall)$/ }).map((b) => b.textContent)

// Waits for the list to load, so the header and empty-state buttons are both there.
const addFromEmptyState = async () =>
  userEvent.click(
    within((await screen.findByText('No contacts yet.')).parentElement!).getByRole('button', {
      name: 'Add contact',
    }),
  )

describe('Contacts', () => {
  it('filters by status, with a count on each filter', async () => {
    mockFetch({ 'GET /contacts': { body: [ada, ben] } })
    renderPage()
    await screen.findByRole('button', { name: 'Ada Price' })
    const filters = screen.getByRole('group', { name: 'Filter by status' })
    expect(within(filters).getByRole('button', { name: /^All\s*2$/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await userEvent.click(within(filters).getByRole('button', { name: /^Customer\s*1$/ }))
    expect(rowNames()).toEqual(['Ben Hall'])
    expect(within(filters).getByRole('button', { name: /^Customer\s*1$/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await userEvent.click(within(filters).getByRole('button', { name: /^Qualified\s*0$/ }))
    expect(rowNames()).toEqual([])

    await userEvent.click(within(filters).getByRole('button', { name: /^All\s*2$/ }))
    expect(rowNames()).toEqual(['Ada Price', 'Ben Hall'])
  })

  it('sorts by status in pipeline order, not alphabetically', async () => {
    // Alphabetically "customer" comes before "lead"; in the pipeline a lead comes first.
    mockFetch({
      'GET /contacts': {
        body: [
          { ...ada, status: 'customer' },
          { ...ben, status: 'lead' },
        ],
      },
    })
    renderPage()
    await screen.findByRole('button', { name: 'Ada Price' })
    await userEvent.click(screen.getByRole('button', { name: 'Status' }))
    expect(rowNames()).toEqual(['Ben Hall', 'Ada Price'])
  })

  it('opens a contact from its row', async () => {
    mockFetch({ 'GET /contacts': { body: [ada] } })
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Ada Price' }))
    expect(await screen.findByText('Contact page')).toBeInTheDocument()
  })

  it('adds a contact linked to an organization', async () => {
    const calls = mockFetch({
      'GET /contacts': { body: [] },
      'GET /organizations': { body: orgs },
      'POST /contacts': { status: 201, body: ben },
    })
    renderPage()
    await addFromEmptyState()
    const dialog = await screen.findByRole('dialog', { name: 'Add contact' })
    expect(within(dialog).getByLabelText(/Status/)).toHaveValue('lead')
    await userEvent.type(within(dialog).getByLabelText(/Name/), 'Cara Long')
    await userEvent.selectOptions(within(dialog).getByLabelText(/Status/), 'Qualified')
    await within(dialog).findByRole('option', { name: 'Bolt' })
    await userEvent.selectOptions(within(dialog).getByLabelText('Organization'), 'Bolt')
    await userEvent.type(within(dialog).getByLabelText('Phone'), ' 555 0100 ')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add contact' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      name: 'Cara Long',
      status: 'qualified',
      job_title: null,
      organization_id: 6,
      email: null,
      phone: '555 0100',
    })
  })

  it('edits a contact with its saved organization selected', async () => {
    const calls = mockFetch({
      'GET /contacts': { body: [ada] },
      'GET /organizations': { body: orgs },
      'PATCH /contacts/1': { body: ada },
    })
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Ada Price' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit contact' })
    await within(dialog).findByRole('option', { name: 'Acme' })
    expect(within(dialog).getByLabelText('Organization')).toHaveValue('5')
    expect(within(dialog).getByLabelText('Job title')).toHaveValue('CTO')
    await userEvent.selectOptions(within(dialog).getByLabelText('Organization'), 'No organization')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(calls.find((c) => c.method === 'PATCH')?.body).toMatchObject({
      name: 'Ada Price',
      organization_id: null,
      email: 'ada@acme.com',
    })
  })

  it('shows a server field error next to the field', async () => {
    mockFetch({
      'GET /contacts': { body: [] },
      'GET /organizations': { body: [] },
      'POST /contacts': {
        status: 422,
        body: {
          detail: [
            {
              loc: ['body', 'email'],
              msg: 'Value error, Enter a valid email',
              type: 'value_error',
            },
          ],
        },
      },
    })
    renderPage()
    await addFromEmptyState()
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText(/Name/), 'Cara Long')
    await userEvent.type(within(dialog).getByLabelText('Email'), 'nope')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add contact' }))
    expect(
      await within(dialog).findByText('Enter a valid email', { selector: '#f-email-error' }),
    ).toBeInTheDocument()
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument()
  })

  it('asks for a name before sending anything', async () => {
    const calls = mockFetch({ 'GET /contacts': { body: [] }, 'GET /organizations': { body: [] } })
    renderPage()
    await addFromEmptyState()
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add contact' }))
    expect(
      await within(dialog).findByText('Required', { selector: '#f-name-error' }),
    ).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
  })

  it('asks before deleting a contact', async () => {
    mockFetch({
      'GET /contacts': { body: [ada] },
      'GET /contacts/1/delete-impact': { body: { activities: 0, deals: 0 } },
    })
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Ada Price' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Delete Ada Price?' })
    await userEvent.click(within(confirm).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })
})
