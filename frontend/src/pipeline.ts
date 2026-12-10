// The pipeline board's layout and figures, kept apart from the drag-and-drop code so they can be tested.
import { STAGES, OPEN_STAGES, type Deal, type Stage } from './api'
import { STAGE_PROBABILITY } from './forms/DealForm'

/** Deal ids per column, top to bottom. */
export type Layout = Record<Stage, number[]>

export function layoutFrom(deals: Deal[]): Layout {
  const layout = Object.fromEntries(STAGES.map((s) => [s, [] as number[]])) as Layout
  for (const d of [...deals].sort((a, b) => a.position - b.position || a.id - b.id))
    layout[d.stage].push(d.id)
  return layout
}

export function columnOf(layout: Layout, id: number | string): Stage | undefined {
  if ((STAGES as readonly string[]).includes(String(id))) return id as Stage
  return STAGES.find((s) => layout[s].includes(Number(id)))
}

/** The layout with one deal moved to an index in a column. */
export function moveInLayout(layout: Layout, id: number, to: Stage, index: number): Layout {
  const next = Object.fromEntries(
    STAGES.map((s) => [s, layout[s].filter((x) => x !== id)]),
  ) as Layout
  const column = next[to]
  column.splice(Math.max(0, Math.min(index, column.length)), 0, id)
  return next
}

/** A deal's probability in a column: its own in its own stage, the stage's usual one once moved. */
export function probabilityIn(deal: Deal, stage: Stage): number {
  return deal.stage === stage ? deal.probability : STAGE_PROBABILITY[stage]
}

export type Totals = { count: number; value: number; expected: number }

export function columnTotals(layout: Layout, byId: Map<number, Deal>, stage: Stage): Totals {
  const deals = layout[stage].map((id) => byId.get(id)).filter((d): d is Deal => d !== undefined)
  return {
    count: deals.length,
    value: deals.reduce((sum, d) => sum + d.value, 0),
    expected: deals.reduce((sum, d) => sum + (d.value * probabilityIn(d, stage)) / 100, 0),
  }
}

/** Totals of the deals still open: every column but Won and Lost. */
export function openTotals(layout: Layout, byId: Map<number, Deal>): Totals {
  return OPEN_STAGES.map((s) => columnTotals(layout, byId, s)).reduce(
    (a, b) => ({
      count: a.count + b.count,
      value: a.value + b.value,
      expected: a.expected + b.expected,
    }),
    { count: 0, value: 0, expected: 0 },
  )
}

/**
 * The layout with a deal put back where the server has it, after the server refused its move.
 * It goes above the first deal that followed it on the server and is still in that column.
 */
export function putBack(layout: Layout, server: Layout, id: number): Layout {
  const stage = columnOf(server, id)
  if (!stage) return layout
  const column = layout[stage].filter((x) => x !== id)
  const next = server[stage].slice(server[stage].indexOf(id) + 1).find((x) => column.includes(x))
  return moveInLayout(layout, id, stage, next === undefined ? column.length : column.indexOf(next))
}
