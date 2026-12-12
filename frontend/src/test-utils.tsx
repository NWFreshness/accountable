import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'

export const TEST_TOKEN = 'test-token'

// Every test that renders through these helpers is signed in.
vi.mock('./auth', () => ({
  useSession: () => ({ status: 'signed-in' }),
  getToken: () => TEST_TOKEN,
  signIn: vi.fn(),
  signOut: vi.fn(),
}))

/** Render inside the app's providers, with a fresh query cache. */
export function renderWithApp(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <MemoryRouter>{ui}</MemoryRouter>
      </QueryClientProvider>,
    ),
  }
}

type Reply = { status?: number; body?: unknown }

/**
 * Replace fetch with canned replies by "METHOD /path", and record the calls.
 * A call without the signed-in token gets the backend's 401.
 */
export function mockFetch(replies: Record<string, Reply | ((body: unknown) => Reply)>) {
  const calls: { method: string; path: string; body: unknown }[] = []
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    const path = url.replace(/^\/api/, '')
    const body = init?.body ? JSON.parse(String(init.body)) : undefined
    calls.push({ method, path, body })
    if (new Headers(init?.headers).get('Authorization') !== `Bearer ${TEST_TOKEN}`) {
      return new Response(JSON.stringify({ detail: 'Sign in required' }), { status: 401 })
    }
    const entry = replies[`${method} ${path}`]
    const reply =
      typeof entry === 'function'
        ? entry(body)
        : (entry ?? { status: 404, body: { detail: 'Not found' } })
    const status = reply.status ?? 200
    return new Response(status === 204 ? null : JSON.stringify(reply.body ?? {}), { status })
  })
  vi.stubGlobal('fetch', fetchMock)
  return calls
}

/** A device whose dark setting the test can flip, firing `change` like a browser does. */
export function fakeDevice(dark: boolean) {
  const listeners = new Set<() => void>()
  const query = {
    matches: dark,
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  }
  vi.stubGlobal('matchMedia', () => query)
  return {
    set(next: boolean) {
      query.matches = next
      listeners.forEach((fn) => fn())
    },
    listeners,
  }
}
