import { useState } from 'react'
import { signIn, type SignInError } from '../auth'
import { Field } from '../components/RecordDialog'

const MESSAGES: Record<SignInError, string> = {
  'wrong-password': 'Email or password is incorrect.',
  unreachable: "Can't reach the sign-in service. Check your connection and try again.",
}

/** The sign-in screen (R40). Shown at whatever path was asked for, so signing in opens it. */
export function SignIn() {
  const [waiting, setWaiting] = useState(false)
  const [error, setError] = useState<SignInError | null>(null)

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setWaiting(true)
    setError(null)
    try {
      await signIn(String(form.get('email')), String(form.get('password')))
    } catch (reason) {
      setError(reason === 'wrong-password' ? reason : 'unreachable')
      setWaiting(false)
    }
  }

  return (
    <main className="signin">
      <form className="signin-panel form" onSubmit={submit}>
        <div className="wordmark">
          <i aria-hidden />
          Accountable
        </div>
        <h1>Sign in</h1>
        <Field label="Email" name="email" errors={{}}>
          <input id="f-email" name="email" type="email" autoComplete="username" required />
        </Field>
        <Field label="Password" name="password" errors={{}}>
          <input
            id="f-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </Field>
        <button type="submit" className="btn primary" disabled={waiting}>
          {waiting ? 'Signing in…' : 'Sign in'}
        </button>
        {error && (
          <p className="form-error" role="alert">
            {MESSAGES[error]}
          </p>
        )}
      </form>
    </main>
  )
}
