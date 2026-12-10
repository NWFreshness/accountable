import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { api, type Organization } from '../api'
import { ConfirmDelete } from '../components/ConfirmDelete'
import { DataTable, type Column } from '../components/DataTable'
import { RecordDialog } from '../components/RecordDialog'
import { OrganizationForm } from '../forms/OrganizationForm'
import { money } from '../format'

const columns: Column<Organization>[] = [
  { accessorKey: 'name', header: 'Name', cell: (i) => <strong>{i.getValue<string>()}</strong> },
  { accessorFn: (o) => o.industry ?? '', id: 'industry', header: 'Industry' },
  {
    accessorFn: (o) => o.website ?? '',
    id: 'website',
    header: 'Website',
    cell: (i) => i.getValue<string>() && <span className="muted">{i.getValue<string>()}</span>,
  },
  {
    accessorKey: 'contact_count',
    header: 'Contacts',
    meta: { right: true },
    cell: (i) => <span className="num">{i.getValue<number>()}</span>,
  },
  {
    accessorKey: 'open_deal_count',
    header: 'Open deals',
    meta: { right: true },
    cell: (i) => <span className="num">{i.getValue<number>()}</span>,
  },
  {
    accessorKey: 'open_value',
    header: 'Open value',
    meta: { right: true, text: (o) => money(o.open_value ?? 0) },
    cell: (i) => <span className="num">{money(i.getValue<number>())}</span>,
  },
]

export function Organizations() {
  const navigate = useNavigate()
  const { data } = useQuery({
    queryKey: ['organizations'],
    queryFn: () => api.get<Organization[]>('/organizations'),
  })
  const [editing, setEditing] = useState<Organization | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Organization | null>(null)

  return (
    <main>
      <div className="page-head">
        <h1>Organizations</h1>
        <span className="spacer" />
        <button type="button" className="btn primary" onClick={() => setEditing('new')}>
          <Plus size={16} aria-hidden /> Add organization
        </button>
      </div>
      {data && (
        <DataTable
          data={data}
          columns={columns}
          noun="organizations"
          onOpen={(o) => navigate(`/organizations/${o.id}`)}
          onEdit={setEditing}
          onDelete={setDeleting}
          onAdd={() => setEditing('new')}
          addLabel="Add organization"
        />
      )}
      <RecordDialog
        open={editing !== null}
        onOpenChange={() => setEditing(null)}
        title={editing === 'new' ? 'Add organization' : 'Edit organization'}
      >
        {editing && (
          <OrganizationForm
            organization={editing === 'new' ? undefined : editing}
            onDone={() => setEditing(null)}
          />
        )}
      </RecordDialog>
      <ConfirmDelete kind="organization" record={deleting} onClose={() => setDeleting(null)} />
    </main>
  )
}
