import { describe, expect, it } from 'vitest'
import { revenueTicks } from './Dashboard'

describe('revenueTicks', () => {
  it('uses round steps from zero past the top value', () => {
    expect(revenueTicks(125_000)).toEqual([0, 50_000, 100_000, 150_000])
    expect(revenueTicks(64_000)).toEqual([0, 25_000, 50_000, 75_000])
    expect(revenueTicks(0)).toEqual([0])
  })
})
