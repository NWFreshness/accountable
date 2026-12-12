import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// A stand-in for Supabase Auth: tests set what signInWithPassword answers.
const supabase = vi.hoisted(() => ({
  options: undefined as unknown,
  listener: undefined as undefined | ((event: string, session: unknown) => void),
  signIn: vi.fn(),
  signOut: vi.fn<(options: unknown) => Promise<{ error: null }>>(async () => ({ error: null })),
}))

vi.mock('@supabase/auth-js', async (actual) => ({
  ...(await actual<object>()),
  GoTrueClient: class {
    constructor(options: unknown) {
      supabase.options = options
    }
    onAuthStateChange(cb: (event: string, session: unknown) => void) {
      supabase.listener = cb
      queueMicrotask(() => cb('INITIAL_SESSION', null))
    }
    signInWithPassword(credentials: unknown) {
      return supabase.signIn(credentials)
    }
    signOut(options: unknown) {
      return supabase.signOut(options)
    }
  },
}))

type Reply = { status?: number; body?: unknown } | 'network-error'

function stubFetch(replies: Record<string, Reply>) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const reply = replies[`${init?.method ?? 'GET'} ${url}`] ?? { status: 404 }
    if (reply === 'network-error') throw new TypeError('Failed to fetch')
    return new Response(JSON.stringify(reply.body ?? {}), { status: reply.status ?? 200 })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const TEST_CONFIG = {
  body: { supabase_url: null, supabase_publishable_key: null, test_sign_in: true },
}
const SUPABASE_CONFIG = {
  body: {
    supabase_url: 'https://proj.supabase.co',
    supabase_publishable_key: 'sb_publishable_x',
    test_sign_in: false,
  },
}

/** A fresh copy of auth.ts, with no session yet. */
async function load() {
  vi.resetModules()
  const auth = await import('./auth')
  const { result } = renderHook(() => auth.useSession())
  await waitFor(() => expect(result.current.status).not.toBe('loading'))
  return { auth, result }
}

beforeEach(() => localStorage.clear())
afterEach(() => {
  vi.unstubAllGlobals()
  supabase.signIn.mockReset()
})

describe('auth with test sign-in', () => {
  it('signs in through the backend and keeps the token', async () => {
    const fetchMock = stubFetch({
      'GET /api/config': TEST_CONFIG,
      'POST /api/test-sign-in': { body: { access_token: 'tok-ana' } },
    })
    const { auth, result } = await load()
    expect(result.current.status).toBe('signed-out')
    expect(auth.getToken()).toBeNull()

    await auth.signIn('ana@example.test', 'test-password')

    await waitFor(() => expect(result.current.status).toBe('signed-in'))
    expect(auth.getToken()).toBe('tok-ana')
    expect(localStorage.getItem('accountable-test-session')).toBe('tok-ana')
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({
      email: 'ana@example.test',
      password: 'test-password',
    })
  })

  it('starts signed in with a kept token', async () => {
    localStorage.setItem('accountable-test-session', 'tok-kept')
    stubFetch({ 'GET /api/config': TEST_CONFIG })
    const { auth, result } = await load()
    expect(result.current.status).toBe('signed-in')
    expect(auth.getToken()).toBe('tok-kept')
  })

  it('rejects a wrong password', async () => {
    stubFetch({
      'GET /api/config': TEST_CONFIG,
      'POST /api/test-sign-in': { status: 401, body: { detail: 'Sign in required' } },
    })
    const { auth } = await load()
    await expect(auth.signIn('ana@example.test', 'nope')).rejects.toBe('wrong-password')
  })

  it('signs out', async () => {
    localStorage.setItem('accountable-test-session', 'tok-kept')
    stubFetch({ 'GET /api/config': TEST_CONFIG })
    const { auth, result } = await load()
    await auth.signOut()
    await waitFor(() => expect(result.current.status).toBe('signed-out'))
    expect(auth.getToken()).toBeNull()
    expect(localStorage.getItem('accountable-test-session')).toBeNull()
  })
})

describe('auth with Supabase', () => {
  it('makes a client for the project from the config', async () => {
    stubFetch({ 'GET /api/config': SUPABASE_CONFIG })
    const { result } = await load()
    expect(result.current.status).toBe('signed-out')
    expect(supabase.options).toMatchObject({
      url: 'https://proj.supabase.co/auth/v1',
      headers: { apikey: 'sb_publishable_x' },
      persistSession: true,
      autoRefreshToken: true,
    })
  })

  it('follows the session Supabase reports, refreshes included', async () => {
    stubFetch({ 'GET /api/config': SUPABASE_CONFIG })
    const { auth, result } = await load()
    supabase.signIn.mockResolvedValue({ data: { session: { access_token: 'sb-1' } }, error: null })

    await auth.signIn('ana@example.test', 'pw')
    await waitFor(() => expect(result.current.status).toBe('signed-in'))
    expect(auth.getToken()).toBe('sb-1')
    expect(supabase.signIn).toHaveBeenCalledWith({ email: 'ana@example.test', password: 'pw' })

    supabase.listener?.('TOKEN_REFRESHED', { access_token: 'sb-2' })
    expect(auth.getToken()).toBe('sb-2')
  })

  it('maps a 400 to wrong-password and a network failure to unreachable', async () => {
    const { AuthApiError, AuthRetryableFetchError } = await import('@supabase/auth-js')
    stubFetch({ 'GET /api/config': SUPABASE_CONFIG })
    const { auth } = await load()

    supabase.signIn.mockResolvedValue({
      data: { session: null },
      error: new AuthApiError('Invalid login credentials', 400, 'invalid_credentials'),
    })
    await expect(auth.signIn('a@b.c', 'x')).rejects.toBe('wrong-password')

    supabase.signIn.mockResolvedValue({
      data: { session: null },
      error: new AuthRetryableFetchError('Failed to fetch', 0),
    })
    await expect(auth.signIn('a@b.c', 'x')).rejects.toBe('unreachable')
  })

  it('signs out of this device only', async () => {
    stubFetch({ 'GET /api/config': SUPABASE_CONFIG })
    const { auth, result } = await load()
    supabase.listener?.('SIGNED_IN', { access_token: 'sb-1' })
    await waitFor(() => expect(result.current.status).toBe('signed-in'))

    await auth.signOut()
    expect(result.current.status).toBe('signed-out')
    expect(supabase.signOut).toHaveBeenCalledWith({ scope: 'local' })
  })
})

describe('auth without the backend', () => {
  it('is signed out, and signing in says the service is unreachable', async () => {
    stubFetch({ 'GET /api/config': 'network-error' })
    const { auth } = await load()
    await expect(auth.signIn('a@b.c', 'x')).rejects.toBe('unreachable')
  })
})
