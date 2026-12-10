import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LateTag, OverdueTag, StageBadge, StatusBadge } from './Badges'

describe('badges', () => {
  it('shows Late only for a late deal', () => {
    const { rerender } = render(<LateTag late={false} />)
    expect(screen.queryByText('Late')).toBeNull()
    rerender(<LateTag late />)
    expect(screen.getByText('Late')).toBeInTheDocument()
  })

  it('shows Overdue only for an overdue follow-up', () => {
    const { rerender } = render(<OverdueTag overdue={false} />)
    expect(screen.queryByText('Overdue')).toBeNull()
    rerender(<OverdueTag overdue />)
    expect(screen.getByText('Overdue')).toBeInTheDocument()
  })

  it('names stages and statuses in plain words', () => {
    render(
      <>
        <StageBadge stage="Negotiation" />
        <StatusBadge status="customer" />
      </>,
    )
    expect(screen.getByText('Negotiation')).toBeInTheDocument()
    expect(screen.getByText('Customer')).toBeInTheDocument()
  })

  it('takes badge colors from theme tokens, so they follow the mode', () => {
    render(
      <>
        <StageBadge stage="Won" />
        <StageBadge stage="Lost" />
        <StatusBadge status="lead" />
      </>,
    )
    expect(screen.getByText('Won').getAttribute('style')).toContain('color: var(--won-text)')
    expect(screen.getByText('Lost').getAttribute('style')).toContain('color: var(--lost-text)')
    expect(screen.getByText('Lead').getAttribute('style')).toContain('var(--cerulean)')
    for (const pill of document.querySelectorAll('.pill'))
      expect(pill.getAttribute('style')).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(/i)
  })
})
