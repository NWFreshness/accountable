import { describe, expect, it } from 'vitest'
import type { Deal, Stage } from './api'
import { columnTotals, layoutFrom, moveInLayout, openTotals, putBack } from './pipeline'

const deal = (
  id: number,
  stage: Stage,
  value: number,
  probability: number,
  position: number,
): Deal => ({
  id,
  stage,
  value,
  probability,
  position,
  name: `Deal ${id}`,
  close_date: null,
  organization_id: null,
  contact_id: null,
  organization_name: null,
  contact_name: null,
  expected_revenue: (value * probability) / 100,
  late: false,
  created_by: null,
  updated_by: null,
})

const deals = [
  deal(1, 'New', 1000, 10, 0),
  deal(2, 'New', 2000, 10, 1),
  deal(3, 'Proposal', 4000, 65, 0), // probability set by hand
  deal(4, 'Won', 9000, 100, 0),
]
const byId = new Map(deals.map((d) => [d.id, d]))

describe('pipeline layout and totals', () => {
  it('orders each column by position', () => {
    const layout = layoutFrom([...deals].reverse())
    expect(layout.New).toEqual([1, 2])
    expect(layout.Lost).toEqual([])
  })

  it('board totals count open deals only', () => {
    expect(openTotals(layoutFrom(deals), byId)).toEqual({
      count: 3,
      value: 7000,
      expected: 100 + 200 + 2600,
    })
  })

  it('moves a card within a column', () => {
    expect(moveInLayout(layoutFrom(deals), 1, 'New', 1).New).toEqual([2, 1])
  })

  it('updates column and board totals as soon as a card moves to another column', () => {
    const moved = moveInLayout(layoutFrom(deals), 2, 'Negotiation', 0)
    expect(columnTotals(moved, byId, 'New')).toEqual({ count: 1, value: 1000, expected: 100 })
    // In its new column the deal takes the stage's usual probability.
    expect(columnTotals(moved, byId, 'Negotiation')).toEqual({
      count: 1,
      value: 2000,
      expected: 1500,
    })
    expect(openTotals(moved, byId).expected).toBe(100 + 1500 + 2600)
  })

  it('a deal moved to Won leaves the open totals', () => {
    const moved = moveInLayout(layoutFrom(deals), 3, 'Won', 0)
    expect(openTotals(moved, byId)).toEqual({ count: 2, value: 3000, expected: 300 })
    expect(columnTotals(moved, byId, 'Won').value).toBe(13000)
  })

  it('moving a card leaves the layout it started from unchanged, so a rollback can return to it', () => {
    const start = layoutFrom(deals)
    const before = openTotals(start, byId)
    moveInLayout(start, 1, 'Lost', 0)
    expect(start.New).toEqual([1, 2])
    expect(openTotals(start, byId)).toEqual(before)
  })

  it('an index past the end puts the card last', () => {
    expect(moveInLayout(layoutFrom(deals), 1, 'Proposal', 99).Proposal).toEqual([3, 1])
  })

  it('a refused move puts the card back where the server has it, keeping other moves', () => {
    const server = layoutFrom(deals)
    // Deal 2 moved to Proposal (refused); deal 1 moved to Won (still saving).
    const shown = moveInLayout(moveInLayout(server, 2, 'Proposal', 0), 1, 'Won', 0)
    const back = putBack(shown, server, 2)
    expect(back.Proposal).toEqual([3])
    expect(back.New).toEqual([2])
    expect(back.Won).toEqual([1, 4])
  })

  it('a refused move goes back above the deal that followed it on the server', () => {
    const server = layoutFrom([...deals, deal(5, 'New', 500, 10, 2)])
    const back = putBack(moveInLayout(server, 1, 'Qualified', 0), server, 1)
    expect(back.New).toEqual([1, 2, 5])
    expect(back.Qualified).toEqual([])
  })
})
