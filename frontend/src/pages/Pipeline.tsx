import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { api, OPEN_STAGES, STAGES, type Deal, type Stage } from '../api'
import { LateTag, STAGE_COLOR } from '../components/Badges'
import { RecordDialog } from '../components/RecordDialog'
import { DealForm } from '../forms/DealForm'
import { formatDate, money } from '../format'
import { columnOf, columnTotals, layoutFrom, moveInLayout, openTotals, probabilityIn, type Layout } from '../pipeline'

/** Column header colors from mockup B: the stage fill, with text dark enough to read on it. */
const HEADER: Record<Stage, { background: string; color: string }> = {
  New: { background: STAGE_COLOR.New.fill, color: '#073B4C' },
  Qualified: { background: STAGE_COLOR.Qualified.fill, color: '#073B4C' },
  Proposal: { background: STAGE_COLOR.Proposal.fill, color: '#073B4C' },
  Negotiation: { background: '#0E7699', color: '#fff' },
  Won: { background: '#073B4C', color: '#fff' },
  Lost: { background: '#E4ECEE', color: '#073B4C' },
}

export function Pipeline() {
  const queryClient = useQueryClient()
  const { data: deals } = useQuery({ queryKey: ['deals'], queryFn: () => api.get<Deal[]>('/deals') })
  // While a card is dragged or its move is saving, the board shows this layout instead of the server's.
  const [override, setOverride] = useState<Layout | null>(null)
  const [dragging, setDragging] = useState<number | null>(null)
  const [adding, setAdding] = useState<Stage | null>(null)
  const [error, setError] = useState<string | null>(null)

  const byId = useMemo(() => new Map((deals ?? []).map((d) => [d.id, d])), [deals])
  const layout = useMemo(() => override ?? layoutFrom(deals ?? []), [override, deals])
  const open = openTotals(layout, byId)

  const move = useMutation({
    mutationFn: (m: { id: number; stage: Stage; index: number }) =>
      api.post(`/deals/${m.id}/move`, { stage: m.stage, index: m.index }),
    onSuccess: async () => {
      await queryClient.invalidateQueries()
      setOverride(null)
    },
    onError: () => {
      setOverride(null) // back to the server's layout
      setError('The move was not saved. The card is back where it was.')
    },
  })

  useEffect(() => {
    if (!error) return
    const t = setTimeout(() => setError(null), 5000)
    return () => clearTimeout(t)
  }, [error])

  // Left and right arrows jump to the next column; up and down move within one (dnd-kit's default).
  const layoutRef = useRef(layout)
  layoutRef.current = layout
  const coordinateGetter: KeyboardCoordinateGetter = (event, args) => {
    const step = event.code === 'ArrowRight' ? 1 : event.code === 'ArrowLeft' ? -1 : 0
    if (!step) return sortableKeyboardCoordinates(event, args)
    const { active, droppableRects } = args.context
    const from = active ? columnOf(layoutRef.current, active.id) : undefined
    const to = from && STAGES[STAGES.indexOf(from) + step]
    const rect = to && droppableRects.get(to)
    if (!rect) return undefined
    event.preventDefault()
    return { x: rect.left, y: rect.top }
  }
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), // a click opens the deal
    useSensor(KeyboardSensor, { coordinateGetter }),
  )

  function onDragStart(e: DragStartEvent) {
    setDragging(Number(e.active.id))
    setOverride(layout)
  }

  // Moving over another column puts the card in it straight away, so its totals follow the card.
  function onDragOver({ active, over }: DragOverEvent) {
    if (!over || !override) return
    const from = columnOf(override, active.id)
    const to = columnOf(override, over.id)
    if (!from || !to || from === to) return
    const overIndex = override[to].indexOf(Number(over.id))
    setOverride(moveInLayout(override, Number(active.id), to, overIndex < 0 ? override[to].length : overIndex))
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    setDragging(null)
    const id = Number(active.id)
    const deal = byId.get(id)
    if (!over || !override || !deal) return setOverride(null)
    const to = columnOf(override, over.id)!
    const overIndex = override[to].indexOf(Number(over.id))
    const index = overIndex < 0 ? override[to].indexOf(id) : overIndex
    const next = moveInLayout(override, id, to, index)
    const before = layoutFrom(deals ?? [])
    if (to === deal.stage && before[to].indexOf(id) === index) return setOverride(null)
    setOverride(next)
    move.mutate({ id, stage: to, index })
  }

  if (!deals) return <main />
  const active = dragging !== null ? byId.get(dragging) : undefined

  return (
    <main>
      <div className="page-head" style={{ alignItems: 'flex-end' }}>
        <div>
          <h1>Pipeline</h1>
          <p className="muted">Drag a card to change its stage or its place. Figures update as you drop.</p>
        </div>
      </div>
      <section className="summary" aria-label="Open pipeline totals">
        <div>
          <div className="muted">Open pipeline</div>
          <div className="big num" data-testid="board-value">{money(open.value)}</div>
        </div>
        <div>
          <div className="muted">Expected revenue</div>
          <div className="big num" style={{ color: 'var(--green-text)' }} data-testid="board-expected">
            {money(open.expected)}
          </div>
        </div>
        <div style={{ flex: 1 }}>
          <div className="muted" style={{ marginBottom: 8 }}>Share of open value by stage</div>
          <div className="share" aria-hidden>
            {OPEN_STAGES.map((s) => {
              const v = columnTotals(layout, byId, s).value
              return v > 0 ? <i key={s} style={{ flex: v, background: STAGE_COLOR[s].fill }} /> : null
            })}
          </div>
        </div>
      </section>

      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={() => { setDragging(null); setOverride(null) }}>
        <div className="board">
          {STAGES.map((stage) => (
            <Column key={stage} stage={stage} ids={layout[stage]} byId={byId} totals={columnTotals(layout, byId, stage)} onAdd={() => setAdding(stage)} />
          ))}
        </div>
        <DragOverlay>{active ? <Card deal={active} stage={columnOf(layout, active.id) ?? active.stage} lifted /> : null}</DragOverlay>
      </DndContext>

      <RecordDialog open={adding !== null} onOpenChange={() => setAdding(null)} title={`Add deal to ${adding}`}>
        {adding && <DealForm stage={adding} onDone={() => setAdding(null)} />}
      </RecordDialog>
      {error && <div className="toast" role="alert">{error}</div>}
    </main>
  )
}

type ColumnProps = {
  stage: Stage
  ids: number[]
  byId: Map<number, Deal>
  totals: { count: number; value: number; expected: number }
  onAdd: () => void
}

function Column({ stage, ids, byId, totals, onAdd }: ColumnProps) {
  const { setNodeRef } = useDroppable({ id: stage })
  return (
    <section className="column" aria-label={`${stage} column`} data-stage={stage}>
      <header style={HEADER[stage]}>
        <div className="t">
          <h2>{stage}</h2>
          <span className="num" data-testid="column-count">{totals.count} {totals.count === 1 ? 'deal' : 'deals'}</span>
        </div>
        <div className="v num" data-testid="column-value">{money(totals.value)}</div>
        <div className="e">
          Expected <span className="num" data-testid="column-expected">{money(totals.expected)}</span>
        </div>
      </header>
      <SortableContext id={stage} items={ids} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className="cards">
          {ids.map((id) => {
            const deal = byId.get(id)
            return deal ? <SortableCard key={id} deal={deal} stage={stage} /> : null
          })}
          <button type="button" className="add-card" onClick={onAdd}>
            <Plus size={14} aria-hidden /> Add deal
          </button>
        </div>
      </SortableContext>
    </section>
  )
}

function SortableCard({ deal, stage }: { deal: Deal; stage: Stage }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: deal.id })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? 'card-slot placeholder' : 'card-slot'}
      {...attributes}
      {...listeners}
      aria-label={`${deal.name}, ${money(deal.value)}. Press space to pick up and move.`}
    >
      <Card deal={deal} stage={stage} />
    </div>
  )
}

function Card({ deal, stage, lifted }: { deal: Deal; stage: Stage; lifted?: boolean }) {
  const probability = probabilityIn(deal, stage)
  const late = deal.late && (stage === deal.stage || !['Won', 'Lost'].includes(stage))
  const meter = stage === 'Won' ? STAGE_COLOR.New.fill : STAGE_COLOR[stage].fill
  return (
    <article className={`card${late ? ' is-late' : ''}${lifted ? ' lifted' : ''}`} data-testid="deal-card" data-deal={deal.name}>
      <Link to={`/deals/${deal.id}`} className="n" draggable={false}>
        {deal.name}
      </Link>
      <span className="o">{deal.organization_name ?? 'No organization'}</span>
      <div className="vrow">
        <b className="num">{money(deal.value)}</b>
        <span className="num" data-testid="card-probability">{probability}%</span>
      </div>
      <div className="meter" aria-hidden>
        <i style={{ width: `${probability}%`, background: meter }} />
      </div>
      <div className="d">
        <span>{!deal.close_date ? 'No close date' : `${late ? 'Was due' : 'Closes'} ${formatDate(deal.close_date, !deal.close_date.startsWith(String(new Date().getFullYear())))}`}</span>
        <LateTag late={late} />
      </div>
    </article>
  )
}
