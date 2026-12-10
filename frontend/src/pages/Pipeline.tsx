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
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { api, OPEN_STAGES, STAGES, type Deal, type Stage } from '../api'
import { LateTag, STAGE_COLOR } from '../components/Badges'
import { RecordDialog } from '../components/RecordDialog'
import { DealForm } from '../forms/DealForm'
import { formatDate, money } from '../format'
import {
  columnOf,
  columnTotals,
  layoutFrom,
  moveInLayout,
  openTotals,
  probabilityIn,
  putBack,
  type Layout,
} from '../pipeline'

/** Column header colors from mockup B: the stage fill, with text dark enough to read on it. */
const HEADER: Record<Stage, { background: string; color: string }> = {
  New: { background: STAGE_COLOR.New.fill, color: 'var(--on-brand)' },
  Qualified: { background: STAGE_COLOR.Qualified.fill, color: 'var(--on-brand)' },
  Proposal: { background: STAGE_COLOR.Proposal.fill, color: 'var(--on-brand)' },
  Negotiation: { background: 'var(--cerulean-deep)', color: 'var(--on-deep)' },
  Won: { background: 'var(--won)', color: 'var(--on-won)' },
  Lost: { background: 'var(--tint)', color: 'var(--ink)' },
}

export function Pipeline() {
  const queryClient = useQueryClient()
  const { data: deals } = useQuery({
    queryKey: ['deals'],
    queryFn: () => api.get<Deal[]>('/deals'),
  })
  // While a card is dragged or its move is saving, the board shows this layout instead of the server's.
  const [override, setOverride] = useState<Layout | null>(null)
  const [dragging, setDragging] = useState<number | null>(null)
  const [adding, setAdding] = useState<Stage | null>(null)
  const [error, setError] = useState<string | null>(null)

  const byId = useMemo(() => new Map((deals ?? []).map((d) => [d.id, d])), [deals])
  const layout = useMemo(() => override ?? layoutFrom(deals ?? []), [override, deals])
  const open = openTotals(layout, byId)

  // Moves still saving, and the layout when the current drag began. The board goes back to the
  // server's layout only once nothing is dragged or saving, so a second drag is never lost.
  const pending = useRef(0)
  const dragStart = useRef<Layout | null>(null)
  function settle() {
    if (pending.current === 0 && dragStart.current === null) setOverride(null)
  }
  /** End a drag without a move: back to how the board was when it began. */
  function cancelDrag() {
    const start = dragStart.current
    dragStart.current = null
    setOverride(pending.current > 0 ? start : null)
  }

  const move = useMutation({
    mutationFn: (m: { id: number; stage: Stage; index: number }) =>
      api.post(`/deals/${m.id}/move`, { stage: m.stage, index: m.index }),
    onSuccess: () => queryClient.invalidateQueries(),
    onError: (_error, m) => {
      setError('The move was not saved. The card is back where it was.')
      // A drag still in the air was planned on a board showing this move: put the card back now,
      // so the drop's index matches the server's column.
      const server = layoutFrom(queryClient.getQueryData<Deal[]>(['deals']) ?? [])
      if (dragStart.current) dragStart.current = putBack(dragStart.current, server, m.id)
      setOverride((o) => o && putBack(o, server, m.id))
    },
    onSettled: () => {
      pending.current -= 1
      settle() // back to the server's layout, which a failed move never changed
    },
  })

  useEffect(() => {
    if (!error) return
    const t = setTimeout(() => setError(null), 5000)
    return () => clearTimeout(t)
  }, [error])

  // Left and right arrows jump to the next column; up and down move within one (dnd-kit's default).
  const layoutRef = useRef(layout)
  useLayoutEffect(() => {
    layoutRef.current = layout
  }, [layout])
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
    dragStart.current = layout
    setOverride(layout)
  }

  // Moving over another column puts the card in it straight away, so its totals follow the card.
  function onDragOver({ active, over }: DragOverEvent) {
    if (!over || !override) return
    const from = columnOf(override, active.id)
    const to = columnOf(override, over.id)
    if (!from || !to || from === to) return
    const overIndex = override[to].indexOf(Number(over.id))
    setOverride(
      moveInLayout(
        override,
        Number(active.id),
        to,
        overIndex < 0 ? override[to].length : overIndex,
      ),
    )
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    setDragging(null)
    const id = Number(active.id)
    const start = dragStart.current
    if (!over || !override || !start || !byId.has(id)) return cancelDrag()
    const to = columnOf(override, over.id)!
    const overIndex = override[to].indexOf(Number(over.id))
    const index = overIndex < 0 ? override[to].indexOf(id) : overIndex
    if (columnOf(start, id) === to && start[to].indexOf(id) === index) return cancelDrag()
    dragStart.current = null
    pending.current += 1
    setOverride(moveInLayout(override, id, to, index))
    move.mutate({ id, stage: to, index })
  }

  if (!deals) return <main />
  const active = dragging !== null ? byId.get(dragging) : undefined

  return (
    <main>
      <div className="page-head" style={{ alignItems: 'flex-end' }}>
        <div>
          <h1>Pipeline</h1>
          <p className="muted">
            Drag a card to change its stage or its place. Figures update as you drop.
          </p>
        </div>
      </div>
      <section className="summary" aria-label="Open pipeline totals">
        <div>
          <div className="muted">Open pipeline</div>
          <div className="big num" data-testid="board-value">
            {money(open.value)}
          </div>
        </div>
        <div>
          <div className="muted">Expected revenue</div>
          <div
            className="big num"
            style={{ color: 'var(--green-text)' }}
            data-testid="board-expected"
          >
            {money(open.expected)}
          </div>
        </div>
        <div style={{ flex: 1 }}>
          <div className="muted" style={{ marginBottom: 8 }}>
            Share of open value by stage
          </div>
          <div className="share" aria-hidden>
            {OPEN_STAGES.map((s) => {
              const v = columnTotals(layout, byId, s).value
              return v > 0 ? (
                <i key={s} style={{ flex: v, background: STAGE_COLOR[s].fill }} />
              ) : null
            })}
          </div>
        </div>
      </section>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => {
          setDragging(null)
          cancelDrag()
        }}
      >
        <div className="board">
          {STAGES.map((stage) => (
            <Column
              key={stage}
              stage={stage}
              ids={layout[stage]}
              byId={byId}
              totals={columnTotals(layout, byId, stage)}
              onAdd={() => setAdding(stage)}
            />
          ))}
        </div>
        <DragOverlay>
          {active ? (
            <Card deal={active} stage={columnOf(layout, active.id) ?? active.stage} lifted />
          ) : null}
        </DragOverlay>
      </DndContext>

      <RecordDialog
        open={adding !== null}
        onOpenChange={() => setAdding(null)}
        title={`Add deal to ${adding}`}
      >
        {adding && <DealForm stage={adding} onDone={() => setAdding(null)} />}
      </RecordDialog>
      {error && (
        <div className="toast" role="alert">
          {error}
        </div>
      )}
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
          <span className="num" data-testid="column-count">
            {totals.count} {totals.count === 1 ? 'deal' : 'deals'}
          </span>
        </div>
        <div className="v num" data-testid="column-value">
          {money(totals.value)}
        </div>
        <div className="e">
          Expected{' '}
          <span className="num" data-testid="column-expected">
            {money(totals.expected)}
          </span>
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
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
  })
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
    <article
      className={`card${late ? ' is-late' : ''}${lifted ? ' lifted' : ''}`}
      data-testid="deal-card"
      data-deal={deal.name}
    >
      <Link to={`/deals/${deal.id}`} className="n" draggable={false}>
        {deal.name}
      </Link>
      <span className="o">{deal.organization_name ?? 'No organization'}</span>
      <div className="vrow">
        <b className="num">{money(deal.value)}</b>
        <span className="num" data-testid="card-probability">
          {probability}%
        </span>
      </div>
      <div className="meter" aria-hidden>
        <i style={{ width: `${probability}%`, background: meter }} />
      </div>
      <div className="d">
        <span>
          {!deal.close_date
            ? 'No close date'
            : `${late ? 'Was due' : 'Closes'} ${formatDate(deal.close_date, !deal.close_date.startsWith(String(new Date().getFullYear())))}`}
        </span>
        <LateTag late={late} />
      </div>
    </article>
  )
}
