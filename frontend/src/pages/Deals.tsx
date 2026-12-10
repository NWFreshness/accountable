import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { api, STAGES, type Deal, type Stage } from '../api'
import { LateTag, StageBadge } from '../components/Badges'
import { ConfirmDelete } from '../components/ConfirmDelete'
import { DataTable, type Column } from '../components/DataTable'
import { RecordDialog } from '../components/RecordDialog'
import { DealForm } from '../forms/DealForm'
import { formatDate, money } from '../format'

export const dealColumns: Column<Deal>[] = [
  { accessorKey: 'name', header: 'Name', cell: (i) => <strong>{i.getValue<string>()}</strong> },
  { accessorFn: (d) => d.organization_name ?? '', id: 'organization', header: 'Organization' },
  { accessorFn: (d) => d.contact_name ?? '', id: 'contact', header: 'Main contact' },
  {
    accessorKey: 'stage',
    header: 'Stage',
    sortFn: (a, b) => STAGES.indexOf(a.original.stage) - STAGES.indexOf(b.original.stage),
    cell: (i) => <StageBadge stage={i.getValue<Stage>()} />,
  },
  {
    accessorKey: 'value',
    header: 'Value',
    meta: { right: true, text: (d) => money(d.value) },
    cell: (i) => <span className="num">{money(i.getValue<number>())}</span>,
  },
  {
    accessorKey: 'probability',
    header: 'Probability',
    meta: { right: true, text: (d) => `${d.probability}%` },
    cell: (i) => <span className="num">{i.getValue<number>()}%</span>,
  },
  {
    accessorFn: (d) => d.close_date ?? '',
    id: 'close_date',
    header: 'Close date',
    meta: { text: (d) => `${formatDate(d.close_date)}${d.late ? ' Late' : ''}` },
    cell: (i) => {
      const d = i.row.original
      return (
        <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
          <span className={d.late ? 'late-date' : undefined}>{formatDate(d.close_date)}</span>
          <LateTag late={d.late} />
        </span>
      )
    },
  },
]

export function Deals() {
  const navigate = useNavigate()
  const { data } = useQuery({ queryKey: ['deals'], queryFn: () => api.get<Deal[]>('/deals') })
  const [editing, setEditing] = useState<Deal | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Deal | null>(null)

  return (
    <main>
      <div className="page-head">
        <h1>Deals</h1>
        <span className="spacer" />
        <button type="button" className="btn primary" onClick={() => setEditing('new')}>
          <Plus size={16} aria-hidden /> Add deal
        </button>
      </div>
      {data && (
        <DataTable
          data={data}
          columns={dealColumns}
          noun="deals"
          onOpen={(d) => navigate(`/deals/${d.id}`)}
          onEdit={setEditing}
          onDelete={setDeleting}
          onAdd={() => setEditing('new')}
          addLabel="Add deal"
        />
      )}
      <RecordDialog
        open={editing !== null}
        onOpenChange={() => setEditing(null)}
        title={editing === 'new' ? 'Add deal' : 'Edit deal'}
      >
        {editing && (
          <DealForm
            deal={editing === 'new' ? undefined : editing}
            onDone={() => setEditing(null)}
          />
        )}
      </RecordDialog>
      <ConfirmDelete kind="deal" record={deleting} onClose={() => setDeleting(null)} />
    </main>
  )
}
