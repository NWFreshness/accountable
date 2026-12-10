import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockFetch, renderWithApp } from '../test-utils'
import { ConfirmDelete, impactText } from './ConfirmDelete'

afterEach(() => vi.unstubAllGlobals())

describe('impactText', () => {
  it('uses the wording of the deletion rules', () => {
    expect(impactText('organization', { contacts: 3, deals: 1 })).toBe(
      'Its 3 contacts and 1 deal will be kept, with no organization.',
    )
    expect(impactText('contact', { activities: 1, deals: 2 })).toBe(
      'Their 1 activity will be deleted. 2 deals will be kept, with no main contact.',
    )
    expect(impactText('deal', { activities: 4 })).toBe('Its 4 activities will be deleted.')
  })
})

describe('ConfirmDelete', () => {
  it('shows the counts from the server, then deletes', async () => {
    const calls = mockFetch({
      'GET /contacts/7/delete-impact': { body: { activities: 5, deals: 2 } },
      'DELETE /contacts/7': { status: 204 },
    })
    const onClose = vi.fn()
    renderWithApp(
      <ConfirmDelete kind="contact" record={{ id: 7, name: 'Ada Price' }} onClose={onClose} />,
    )
    expect(screen.getByRole('alertdialog', { name: 'Delete Ada Price?' })).toBeInTheDocument()
    expect(
      await screen.findByText(
        'Their 5 activities will be deleted. 2 deals will be kept, with no main contact.',
      ),
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Delete contact' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(calls.map((c) => `${c.method} ${c.path}`)).toContain('DELETE /contacts/7')
  })

  it('deletes nothing when cancelled', async () => {
    const calls = mockFetch({ 'GET /deals/3/delete-impact': { body: { activities: 0 } } })
    const onClose = vi.fn()
    renderWithApp(
      <ConfirmDelete kind="deal" record={{ id: 3, name: 'Big deal' }} onClose={onClose} />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalled()
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
  })

  it("does not show a failed delete's error on the next record", async () => {
    mockFetch({
      'GET /deals/3/delete-impact': { body: { activities: 0 } },
      'DELETE /deals/3': { status: 500, body: { detail: 'Server error' } },
      'GET /deals/4/delete-impact': { body: { activities: 0 } },
    })
    // Closing the first dialog opens one for another deal, as picking the next row would.
    function Harness() {
      const [record, setRecord] = useState({ id: 3, name: 'Big deal' })
      return (
        <ConfirmDelete
          kind="deal"
          record={record}
          onClose={() => setRecord({ id: 4, name: 'Other deal' })}
        />
      )
    }
    renderWithApp(<Harness />)
    await screen.findByText('Its 0 activities will be deleted.')
    await userEvent.click(screen.getByRole('button', { name: 'Delete deal' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Server error')
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await screen.findByRole('alertdialog', { name: 'Delete Other deal?' })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
