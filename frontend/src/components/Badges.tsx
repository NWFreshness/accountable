import type { Stage, Status } from '../api'
import { STATUS_LABEL } from '../format'

/** Fill and text color per stage: the brand order, Won in Midnight, Lost in grey (spec concern 10). */
export const STAGE_COLOR: Record<Stage, { fill: string; text: string }> = {
  New: { fill: '#06D6A0', text: '#037A5B' },
  Qualified: { fill: '#FFC145', text: '#8A5A00' },
  Proposal: { fill: '#F78C6B', text: '#A84A2C' },
  Negotiation: { fill: '#118AB2', text: '#0E7699' },
  Won: { fill: '#073B4C', text: '#073B4C' },
  Lost: { fill: '#CDD8DB', text: '#4F6B74' },
}

const STATUS_COLOR: Record<Status, { fill: string; text: string }> = {
  lead: STAGE_COLOR.Negotiation,
  qualified: STAGE_COLOR.Qualified,
  customer: STAGE_COLOR.New,
}

function tinted(c: { fill: string; text: string }) {
  return { background: c.fill + '2E', color: c.text }
}

export function StageBadge({ stage }: { stage: Stage }) {
  return (
    <span className="pill" style={tinted(STAGE_COLOR[stage])}>
      {stage}
    </span>
  )
}

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className="pill" style={tinted(STATUS_COLOR[status])}>
      {STATUS_LABEL[status]}
    </span>
  )
}

export function LateTag({ late }: { late: boolean }) {
  return late ? <span className="pill late">Late</span> : null
}

export function OverdueTag({ overdue }: { overdue: boolean }) {
  return overdue ? <span className="pill late">Overdue</span> : null
}
