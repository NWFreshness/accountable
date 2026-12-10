import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithApp } from '../test-utils'
import { ActivityForm } from './ActivityForm'
import { RecordDialog } from './RecordDialog'

describe('RecordDialog', () => {
  it('focuses the field a form marks, not the first one', async () => {
    renderWithApp(
      <RecordDialog open onOpenChange={vi.fn()} title="Log activity">
        <ActivityForm link={{ contact_id: 2 }} onDone={vi.fn()} />
      </RecordDialog>,
    )
    await waitFor(() => expect(screen.getByLabelText(/What happened/)).toHaveFocus())
  })
})
