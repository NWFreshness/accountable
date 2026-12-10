import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { toInputDateTime } from '../format'
import { mockFetch, renderWithApp } from '../test-utils'
import { ActivityForm } from './ActivityForm'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('ActivityForm', () => {
  it('checks required fields before sending anything', async () => {
    const calls = mockFetch({})
    renderWithApp(<ActivityForm link={{ contact_id: 2 }} onDone={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }))
    expect(
      await screen.findByText('Required', { selector: '#f-description-error' }),
    ).toBeInTheDocument()
    expect(calls).toEqual([])
  })

  it('defaults the time to now and logs the activity on the record', async () => {
    const calls = mockFetch({ 'POST /activities': { status: 201, body: { id: 1 } } })
    const onDone = vi.fn()
    renderWithApp(<ActivityForm link={{ deal_id: 4 }} onDone={onDone} />)
    const when = screen.getByLabelText(/When/) as HTMLInputElement
    expect(when.value).toBe(toInputDateTime(new Date()))

    await userEvent.click(screen.getByLabelText('Call'))
    await userEvent.type(screen.getByLabelText(/What happened/), 'Talked about price')
    await userEvent.type(screen.getByLabelText(/Follow up on/), '2026-12-20')
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }))

    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(calls[0].body).toMatchObject({
      type: 'call',
      description: 'Talked about price',
      follow_up_date: '2026-12-20',
      deal_id: 4,
    })
  })

  it('shows a field error from the server next to the field', async () => {
    mockFetch({
      'POST /activities': {
        status: 422,
        body: {
          detail: [
            {
              loc: ['body', 'description'],
              msg: 'String should have at least 1 character',
              type: 'string_too_short',
            },
          ],
        },
      },
    })
    const onDone = vi.fn()
    renderWithApp(<ActivityForm link={{ contact_id: 2 }} onDone={onDone} />)
    await userEvent.type(screen.getByLabelText(/What happened/), ' ')
    await userEvent.type(screen.getByLabelText(/What happened/), 'x')
    await userEvent.click(screen.getByRole('button', { name: 'Log activity' }))
    expect(
      await screen.findByText('Required', { selector: '#f-description-error' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/What happened/).closest('.field')).toHaveClass('invalid')
    expect(onDone).not.toHaveBeenCalled()
  })
})
