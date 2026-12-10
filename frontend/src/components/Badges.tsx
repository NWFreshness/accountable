import type { Stage, Status } from '../api'
import { STATUS_LABEL } from '../format'

/** Fill and text color per stage, as theme tokens so they follow the mode (spec decision 10). */
export const STAGE_COLOR: Record<Stage, { fill: string; text: string }> = {
  New: { fill: 'var(--green)', text: 'var(--green-text)' },
  Qualified: { fill: 'var(--marigold)', text: 'var(--marigold-text)' },
  Proposal: { fill: 'var(--coral)', text: 'var(--coral-text)' },
  Negotiation: { fill: 'var(--cerulean)', text: 'var(--cerulean-text)' },
  Won: { fill: 'var(--won)', text: 'var(--won-text)' },
  Lost: { fill: 'var(--lost)', text: 'var(--lost-text)' },
}

const STATUS_COLOR: Record<Status, { fill: string; text: string }> = {
  lead: STAGE_COLOR.Negotiation,
  qualified: STAGE_COLOR.Qualified,
  customer: STAGE_COLOR.New,
}

function tinted(c: { fill: string; text: string }) {
  return { background: `color-mix(in srgb, ${c.fill} 18%, transparent)`, color: c.text }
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
