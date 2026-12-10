import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockFetch, renderWithApp } from '../test-utils'
import { TopBar } from './TopBar'

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
  delete document.documentElement.dataset.mode
})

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

  it('switches to dark mode and back, and remembers the choice', async () => {
    mockFetch({})
    renderBar()
    const toDark = screen.getByRole('button', { name: 'Switch to dark mode' })
    expect(toDark.querySelector('.lucide-moon')).not.toBeNull()

    await userEvent.click(toDark)
    expect(document.documentElement).toHaveAttribute('data-mode', 'dark')
    expect(localStorage.getItem('accountable-mode')).toBe('dark')
    const toLight = screen.getByRole('button', { name: 'Switch to light mode' })
    expect(toLight.querySelector('.lucide-sun')).not.toBeNull()

    await userEvent.click(toLight)
    expect(document.documentElement).not.toHaveAttribute('data-mode')
    expect(localStorage.getItem('accountable-mode')).toBe('light')
    expect(screen.getByRole('button', { name: 'Switch to dark mode' })).toBeInTheDocument()
  })

  it('starts in dark mode when dark is saved', () => {
    localStorage.setItem('accountable-mode', 'dark')
    mockFetch({})
    renderBar()
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toBeInTheDocument()
  })

  it('puts the toggle on the right, after Add deal', () => {
    mockFetch({})
    renderBar()
    const buttons = within(screen.getByRole('banner')).getAllByRole('button')
    expect(buttons.map((b) => b.getAttribute('aria-label') ?? b.textContent?.trim())).toEqual([
      'Add deal',
      'Switch to dark mode',
    ])
  })
})
