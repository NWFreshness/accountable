import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// The real auth.ts, through test sign-in, so these tests cover signing in and out end to end.
type Reply = { status?: number; body?: unknown } | Promise<never>

function stubFetch(replies: Record<string, (auth: string | null) => Reply>) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const auth = new Headers(init?.headers).get('Authorization')
      const reply = await (replies[`${init?.method ?? 'GET'} ${url}`]?.(auth) ?? { status: 404 })
      return new Response(JSON.stringify(reply.body ?? {}), { status: reply.status ?? 200 })
    }),
  )
}

const CONFIG = () => ({
  body: { supabase_url: null, supabase_publishable_key: null, test_sign_in: true },
})
const ACME = { id: 1, name: 'Acme', website: null, industry: null, notes: null }

/** A fresh App, with a fresh session and query cache. */
async function renderApp(path: string) {
  vi.resetModules()
  window.history.pushState({}, '', path)
  const { App } = await import('./App')
  const auth = await import('./auth')
  render(<App />)
  return auth
}

// The first import of the app transforms every module, seconds on a busy machine; pay it here,
// not inside the first test's 5 s limit. Each test still gets fresh modules from renderApp.
beforeAll(() => import('./App'))
beforeEach(() => localStorage.clear())
afterEach(() => {
  vi.unstubAllGlobals()
  window.history.pushState({}, '', '/')
})

describe('App signed in', () => {
  beforeEach(() => localStorage.setItem('accountable-test-session', 'tok-ana'))

  it('routes a section URL to its page', async () => {
    stubFetch({ 'GET /api/config': CONFIG, 'GET /api/organizations': () => ({ body: [] }) })
    await renderApp('/organizations')
    expect(
      await screen.findByRole('heading', { name: 'Organizations', level: 1 }),
    ).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Sections' })).toBeInTheDocument()
  })

  it('says when a page does not exist', async () => {
    stubFetch({ 'GET /api/config': CONFIG })
    await renderApp('/nowhere')
    expect(await screen.findByText('This page does not exist.')).toBeInTheDocument()
  })

  it('shows the sign-in screen at the same address when the session has ended', async () => {
    stubFetch({
      'GET /api/config': CONFIG,
      'GET /api/organizations': () => ({ status: 401, body: { detail: 'Sign in required' } }),
    })
    await renderApp('/organizations')
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/organizations')
    expect(localStorage.getItem('accountable-test-session')).toBeNull()
  })

  it('forgets the last person’s data on sign-out', async () => {
    stubFetch({
      'GET /api/config': CONFIG,
      'POST /api/test-sign-in': () => ({ body: { access_token: 'tok-ben' } }),
      // Ana sees Acme; Ben's list never arrives, so anything shown would be Ana's.
      'GET /api/organizations': (auth) =>
        auth === 'Bearer tok-ana' ? { body: [ACME] } : new Promise<never>(() => {}),
    })
    const auth = await renderApp('/organizations')
    expect(await screen.findByRole('button', { name: 'Acme' })).toBeInTheDocument()

    await auth.signOut()
    await auth.signIn('ben@example.test', 'test-password')

    expect(
      await screen.findByRole('heading', { name: 'Organizations', level: 1 }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Acme')).not.toBeInTheDocument()
  })
})

describe('App signed out', () => {
  it.each(['/', '/deals/3', '/nope'])('shows only the sign-in screen at %s', async (path) => {
    stubFetch({ 'GET /api/config': CONFIG })
    await renderApp(path)
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Sections' })).not.toBeInTheDocument()
    expect(window.location.pathname).toBe(path)
  })

  it('opens the page that was asked for once signed in', async () => {
    stubFetch({
      'GET /api/config': CONFIG,
      'POST /api/test-sign-in': () => ({ body: { access_token: 'tok-ana' } }),
      'GET /api/organizations': (auth) =>
        auth === 'Bearer tok-ana' ? { body: [ACME] } : { status: 401 },
    })
    await renderApp('/organizations')
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('Email'), 'ana@example.test')
    await user.type(screen.getByLabelText('Password'), 'test-password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('button', { name: 'Acme' })).toBeInTheDocument()
  })
})
