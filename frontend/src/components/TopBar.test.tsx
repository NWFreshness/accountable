import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockFetch, renderWithApp } from '../test-utils'
import { TopBar } from './TopBar'

afterEach(() => vi.unstubAllGlobals())

function renderBar() {
  return renderWithApp(
    <>
      <TopBar />
      <Routes>
        <Route path="/" element={<p>Home</p>} />
        <Route path="/contacts" element={<p>Contacts list</p>} />
        <Route path="/deals/:id" element={<p>Deal page</p>} />
      </Routes>
    </>,
  )
}

const lists = { 'GET /organizations': { body: [] }, 'GET /contacts': { body: [] } }

describe('TopBar', () => {
  it('marks the current section and moves between sections', async () => {
    mockFetch({})
    renderBar()
    const nav = screen.getByRole('navigation', { name: 'Sections' })
    expect(within(nav).getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await userEvent.click(within(nav).getByRole('link', { name: 'Contacts' }))
    expect(screen.getByText('Contacts list')).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: 'Contacts' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(within(nav).getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current')
  })

  it('has the search box between the sections and Add deal', () => {
    mockFetch({})
    renderBar()
    const bar = screen.getByRole('banner')
    const box = within(bar).getByRole('combobox')
    const nav = within(bar).getByRole('navigation', { name: 'Sections' })
    const add = within(bar).getByRole('button', { name: 'Add deal' })
    expect(nav.compareDocumentPosition(box)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(box.compareDocumentPosition(add)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('adds a deal from anywhere and opens it', async () => {
    const calls = mockFetch({
      ...lists,
      'POST /deals': { status: 201, body: { id: 42, name: 'Quick deal' } },
    })
    renderBar()
    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add deal' })
    await userEvent.type(within(dialog).getByLabelText(/Name/), 'Quick deal')
    await userEvent.type(within(dialog).getByLabelText(/Value/), '100')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add deal' }))
    expect(await screen.findByText('Deal page')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({
      name: 'Quick deal',
      value: 100,
      stage: 'New',
    })
  })

  it('stays put when adding a deal is cancelled', async () => {
    mockFetch(lists)
    renderBar()
    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }))
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByText('Home')).toBeInTheDocument()
  })

  it('has the search box and the account menu, and no light/dark toggle', () => {
    mockFetch({})
    renderBar()
    const bar = screen.getByRole('banner')
    expect(within(bar).getByRole('combobox', { name: 'Search' })).toBeInTheDocument()
    const buttons = within(bar).getAllByRole('button')
    expect(buttons.map((b) => b.getAttribute('aria-label') ?? b.textContent?.trim())).toEqual([
      'Add deal',
      'Account menu',
    ])
  })
})
