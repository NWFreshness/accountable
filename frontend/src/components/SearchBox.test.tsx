import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SearchResults } from '../api'
import { mockFetch, renderWithApp } from '../test-utils'
import { SearchBox } from './SearchBox'

afterEach(() => vi.unstubAllGlobals())

const ACME: SearchResults = {
  organizations: [{ id: 1, name: 'Acme' }],
  contacts: [
    { id: 2, name: 'Ada Acme', organization: 'Acme' },
    { id: 3, name: 'Acme Solo', organization: null },
  ],
  deals: [{ id: 4, name: 'Acme renewal', organization: 'Acme', stage: 'Proposal' }],
}

function renderBox() {
  return renderWithApp(
    <>
      <SearchBox />
      <button type="button">Elsewhere</button>
      <Routes>
        <Route path="/" element={<p>Home</p>} />
        <Route path="/organizations/:id" element={<p>Organization page</p>} />
        <Route path="/contacts/:id" element={<p>Contact page</p>} />
        <Route path="/deals/:id" element={<p>Deal page</p>} />
      </Routes>
    </>,
  )
}

const box = () => screen.getByRole('combobox', { name: 'Search' })
const options = () => screen.getAllByRole('option')

async function typeAndWait(text: string) {
  await userEvent.type(box(), text)
  return screen.findByRole('listbox')
}

describe('SearchBox', () => {
  it('waits 200 ms after the last keystroke before searching', async () => {
    const calls = mockFetch({ 'GET /search?q=acme': { body: ACME } })
    renderBox()
    await userEvent.type(box(), 'acme')
    expect(calls).toEqual([])
    await screen.findByRole('listbox')
    expect(calls.map((c) => c.path)).toEqual(['/search?q=acme'])
  })

  it('lists the groups in order, with the organization and stage badge, leaving out empty ones', async () => {
    mockFetch({ 'GET /search?q=acme': { body: { ...ACME, organizations: [] } } })
    renderBox()
    const list = await typeAndWait('acme')
    const groups = within(list).getAllByRole('group')
    expect(groups.map((g) => g.getAttribute('aria-label'))).toEqual(['Contacts', 'Deals'])
    expect(within(groups[0]).getAllByRole('option')[0]).toHaveTextContent('Ada AcmeAcme')
    expect(within(groups[0]).getAllByRole('option')[1]).toHaveTextContent(/^Acme Solo$/)
    const deal = within(groups[1]).getByRole('option')
    expect(deal).toHaveTextContent('Acme renewalAcme')
    expect(within(deal).getByText('Proposal')).toHaveClass('pill')
  })

  it('says when nothing matches', async () => {
    mockFetch({ 'GET /search?q=zzz': { body: { organizations: [], contacts: [], deals: [] } } })
    renderBox()
    const list = await typeAndWait('zzz')
    expect(list).toHaveTextContent("No organizations, contacts or deals match 'zzz'.")
  })

  it('says when the search fails', async () => {
    mockFetch({ 'GET /search?q=acme': { status: 500, body: { detail: 'boom' } } })
    renderBox()
    const list = await typeAndWait('acme')
    expect(
      await within(list).findByText("Search isn't working right now. Try again."),
    ).toBeVisible()
  })

  it('keeps the last results while a new search loads', async () => {
    let release: (r: Response) => void = () => {}
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url.endsWith('q=acme')
          ? new Response(JSON.stringify(ACME))
          : new Promise<Response>((resolve) => (release = resolve)),
      ),
    )
    renderBox()
    await typeAndWait('acme')
    await userEvent.type(box(), 'x')
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2))
    expect(screen.getByRole('option', { name: /Acme renewal/ })).toBeInTheDocument()
    act(() => release(new Response(JSON.stringify({ ...ACME, deals: [] }))))
    await waitFor(() => expect(screen.queryByText('Acme renewal')).not.toBeInTheDocument())
  })

  it('has no dropdown with nothing typed', async () => {
    const calls = mockFetch({})
    renderBox()
    await userEvent.type(box(), '   ')
    await new Promise((r) => setTimeout(r, 250))
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(calls).toEqual([])
  })

  it('follows the combobox pattern', async () => {
    mockFetch({ 'GET /search?q=acme': { body: ACME } })
    renderBox()
    expect(box()).toHaveAttribute('aria-expanded', 'false')
    const list = await typeAndWait('acme')
    expect(box()).toHaveAttribute('aria-expanded', 'true')
    expect(box()).toHaveAttribute('aria-controls', list.id)
    expect(box()).not.toHaveAttribute('aria-activedescendant')
    await userEvent.keyboard('{ArrowDown}')
    expect(box()).toHaveAttribute('aria-activedescendant', options()[0].id)
    expect(options()[0]).toHaveAttribute('aria-selected', 'true')
  })

  it('moves with Down and Up across the groups and opens the highlighted result with Enter', async () => {
    mockFetch({ 'GET /search?q=acme': { body: ACME } })
    renderBox()
    await typeAndWait('acme')
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowUp}')
    expect(options()[2]).toHaveAttribute('aria-selected', 'true')
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByText('Contact page')).toBeInTheDocument()
    expect(box()).toHaveValue('')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('opens the first result on Enter when none is highlighted', async () => {
    mockFetch({ 'GET /search?q=acme': { body: ACME } })
    renderBox()
    await typeAndWait('acme')
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByText('Organization page')).toBeInTheDocument()
  })

  it('opens a result on click, clears the box and closes the dropdown', async () => {
    mockFetch({ 'GET /search?q=acme': { body: ACME } })
    renderBox()
    await typeAndWait('acme')
    await userEvent.click(screen.getByRole('option', { name: /Acme renewal/ }))
    expect(await screen.findByText('Deal page')).toBeInTheDocument()
    expect(box()).toHaveValue('')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('closes with Esc and with a click outside', async () => {
    mockFetch({ 'GET /search?q=acme': { body: ACME } })
    renderBox()
    await typeAndWait('acme')
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    await userEvent.keyboard('{ArrowDown}')
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(screen.getByText('Home')).toBeInTheDocument()
  })
})
