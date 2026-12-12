// Who is signed in, through Supabase Auth or the backend's test sign-in, as GET /api/config says.
import { GoTrueClient, isAuthApiError } from '@supabase/auth-js'
import { useSyncExternalStore } from 'react'

type Config = {
  supabase_url: string | null
  supabase_publishable_key: string | null
  test_sign_in: boolean
}
type Session = { status: 'loading' | 'signed-out' | 'signed-in' }
export type SignInError = 'wrong-password' | 'unreachable'

const TEST_SESSION = 'accountable-test-session'
const listeners = new Set<() => void>()
let session: Session = { status: 'loading' }
let token: string | null = null
// null when the config could not be fetched; the next sign-in tries again.
let mode: Promise<GoTrueClient | 'test' | null> | undefined

function setToken(next: string | null) {
  token = next
  session = { status: next ? 'signed-in' : 'signed-out' }
  listeners.forEach((l) => l())
}

async function start(): Promise<GoTrueClient | 'test'> {
  const res = await fetch('/api/config')
  if (!res.ok) throw new Error(`GET /api/config returned ${res.status}`)
  const config: Config = await res.json()
  if (config.test_sign_in) {
    setToken(localStorage.getItem(TEST_SESSION))
    return 'test'
  }
  const client = new GoTrueClient({
    url: `${config.supabase_url}/auth/v1`,
    headers: { apikey: config.supabase_publishable_key ?? '' },
    persistSession: true,
    autoRefreshToken: true,
  })
  // Fires with the stored session at start, then on every sign-in, refresh and sign-out.
  client.onAuthStateChange((_event, s) => setToken(s?.access_token ?? null))
  return client
}

function connect() {
  mode ??= start().catch(() => {
    mode = undefined
    setToken(null)
    return null
  })
  return mode
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  void connect()
  return () => listeners.delete(listener)
}

export function useSession(): Session {
  return useSyncExternalStore(subscribe, () => session)
}

export function getToken() {
  return token
}

/** Resolves once signed in, or rejects with a SignInError. */
export async function signIn(email: string, password: string): Promise<void> {
  const client = await connect()
  if (client === 'test') return testSignIn(email, password)
  if (!client) throw 'unreachable' satisfies SignInError
  const { data, error } = await client.signInWithPassword({ email, password })
  if (error) {
    throw (
      isAuthApiError(error) && error.status === 400 ? 'wrong-password' : 'unreachable'
    ) satisfies SignInError
  }
  setToken(data.session.access_token)
}

async function testSignIn(email: string, password: string) {
  const res = await fetch('/api/test-sign-in', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  }).catch(() => null)
  if (!res?.ok) throw (res?.status === 401 ? 'wrong-password' : 'unreachable') satisfies SignInError
  const { access_token } = await res.json()
  localStorage.setItem(TEST_SESSION, access_token)
  setToken(access_token)
}

/** Ends the session on this device only. */
export async function signOut() {
  localStorage.removeItem(TEST_SESSION)
  setToken(null)
  const client = await mode
  if (client && client !== 'test') await client.signOut({ scope: 'local' })
}
