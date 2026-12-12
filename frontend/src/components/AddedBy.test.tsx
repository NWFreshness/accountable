import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AddedBy } from './AddedBy'

describe('AddedBy', () => {
  it('names who added and who last changed the record', () => {
    render(<AddedBy created_by="Ana Ruiz" updated_by="Ben Ode" />)
    expect(screen.getByText('Added by Ana Ruiz · Last changed by Ben Ode')).toBeInTheDocument()
  })

  it('shows Sample data for a record nobody added', () => {
    render(<AddedBy created_by={null} updated_by={null} />)
    expect(
      screen.getByText('Added by Sample data · Last changed by Sample data'),
    ).toBeInTheDocument()
  })

  it('shows a person without a name by email', () => {
    render(<AddedBy created_by="Ana Ruiz" updated_by="ben@example.test" />)
    expect(screen.getByText(/Last changed by ben@example\.test/)).toBeInTheDocument()
  })
})
