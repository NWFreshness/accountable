import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { signIn } from '../auth'
import { SignIn } from './SignIn'

vi.mock('../auth', () => ({ signIn: vi.fn() }))

afterEach(() => vi.mocked(signIn).mockReset())

async function fillAndSend() {
  const user = userEvent.setup()
  render(<SignIn />)
  await user.type(screen.getByLabelText('Email'), 'ana@example.test')
  await user.type(screen.getByLabelText('Password'), 'test-password')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
}

describe('SignIn', () => {
  it('needs both fields', () => {
    render(<SignIn />)
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toBeRequired()
    expect(screen.getByLabelText('Password')).toBeRequired()
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password')
  })

  it('says it is signing in while it waits', async () => {
    vi.mocked(signIn).mockReturnValue(new Promise(() => {}))
    await fillAndSend()
    expect(screen.getByRole('button', { name: 'Signing in…' })).toBeDisabled()
    expect(signIn).toHaveBeenCalledWith('ana@example.test', 'test-password')
  })

  it('says when the email or password is wrong', async () => {
    vi.mocked(signIn).mockRejectedValue('wrong-password')
    await fillAndSend()
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.')
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled()
  })

  it('says when the sign-in service cannot be reached', async () => {
    vi.mocked(signIn).mockRejectedValue('unreachable')
    await fillAndSend()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Can't reach the sign-in service. Check your connection and try again.",
    )
  })
})
