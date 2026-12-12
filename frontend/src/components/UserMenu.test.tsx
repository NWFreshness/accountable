import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
// test-utils first: it mocks ../auth, signed in, before ../auth loads.
import { fakeDevice, mockFetch, renderWithApp } from '../test-utils'
import { signOut } from '../auth'
import type { Me } from '../api'
import { UserMenu } from './UserMenu'

const ANA: Me = { id: 'user-ana', name: 'Ana Ruiz', email: 'ana@example.test', initials: 'AR' }
const BEN: Me = { id: 'user-ben', name: null, email: 'ben@example.test', initials: 'B' }
const html = document.documentElement

afterEach(() => {
  vi.unstubAllGlobals()
  vi.mocked(signOut).mockClear()
  localStorage.clear()
  delete html.dataset.mode
})

async function openMenu(me = ANA) {
  mockFetch({ 'GET /me': { body: me } })
  renderWithApp(<UserMenu />)
  const button = screen.getByRole('button', { name: 'Account menu' })
  await waitFor(() => expect(button).toHaveTextContent(me.initials))
  await userEvent.click(button)
  return screen.findByRole('menu')
}

const choice = (name: string) => screen.getByRole('menuitemradio', { name })

describe('UserMenu', () => {
  it('shows the initials on a button labelled Account menu', async () => {
    mockFetch({ 'GET /me': { body: ANA } })
    renderWithApp(<UserMenu />)
    const button = screen.getByRole('button', { name: 'Account menu' })
    await waitFor(() => expect(button).toHaveTextContent(/^AR$/))
  })

  it('shows the name and email', async () => {
    const menu = await openMenu()
    expect(within(menu).getByText('Ana Ruiz')).toBeInTheDocument()
    expect(within(menu).getByText('ana@example.test')).toBeInTheDocument()
  })

  it('shows the email only once when there is no name', async () => {
    const menu = await openMenu(BEN)
    expect(within(menu).getAllByText('ben@example.test')).toHaveLength(1)
  })

  it('ticks the current theme, System when nothing is saved', async () => {
    await openMenu()
    expect(choice('System')).toHaveAttribute('aria-checked', 'true')
    expect(choice('Light')).toHaveAttribute('aria-checked', 'false')
    expect(choice('Dark')).toHaveAttribute('aria-checked', 'false')
  })

  it('applies and saves a chosen theme', async () => {
    fakeDevice(false)
    await openMenu()
    await userEvent.click(choice('Dark'))
    expect(html).toHaveAttribute('data-mode', 'dark')
    expect(localStorage.getItem('accountable-mode')).toBe('dark')
    await userEvent.click(screen.getByRole('button', { name: 'Account menu' }))
    expect(choice('Dark')).toHaveAttribute('aria-checked', 'true')
  })

  it('signs out', async () => {
    await openMenu()
    await userEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }))
    expect(signOut).toHaveBeenCalledOnce()
  })

  it('works from the keyboard', async () => {
    fakeDevice(false)
    mockFetch({ 'GET /me': { body: ANA } })
    renderWithApp(<UserMenu />)
    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'Account menu' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await screen.findByRole('menu')
    // Light, then Dark: the first item gets focus when the menu opens from the keyboard.
    await waitFor(() => expect(choice('Light')).toHaveFocus())
    await userEvent.keyboard('{ArrowDown}{Enter}')
    expect(html).toHaveAttribute('data-mode', 'dark')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    await userEvent.keyboard(' ')
    await screen.findByRole('menu')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
  })
})
