import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { api, STATUSES, type Contact, type Status } from '../api'
import { StatusBadge } from '../components/Badges'
import { ConfirmDelete } from '../components/ConfirmDelete'
import { DataTable, type Column } from '../components/DataTable'
import { RecordDialog } from '../components/RecordDialog'
import { ContactForm } from '../forms/ContactForm'
import { STATUS_LABEL } from '../format'

const STATUS_ORDER: Record<Status, number> = { lead: 0, qualified: 1, customer: 2 }

export const contactColumns: Column<Contact>[] = [
  { accessorKey: 'name', header: 'Name', cell: (i) => <strong>{i.getValue<string>()}</strong> },
  {
    accessorKey: 'status',
    header: 'Status',
    sortFn: (a, b) => STATUS_ORDER[a.original.status] - STATUS_ORDER[b.original.status],
    meta: { text: (c) => STATUS_LABEL[c.status] },
    cell: (i) => <StatusBadge status={i.getValue<Status>()} />,
  },
  { accessorFn: (c) => c.organization_name ?? '', id: 'organization', header: 'Organization' },
  { accessorFn: (c) => c.job_title ?? '', id: 'job_title', header: 'Job title' },
  { accessorFn: (c) => c.email ?? '', id: 'email', header: 'Email' },
  {
    accessorFn: (c) => c.phone ?? '',
    id: 'phone',
    header: 'Phone',
    cell: (i) => <span className="num">{i.getValue<string>()}</span>,
  },
]

export function Contacts() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const status = params.get('status') as Status | null
  const { data } = useQuery({
    queryKey: ['contacts'],
    queryFn: () => api.get<Contact[]>('/contacts'),
  })
  const [editing, setEditing] = useState<Contact | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Contact | null>(null)
  const shown = data?.filter((c) => !status || c.status === status)
  const count = (s?: Status) => data?.filter((c) => !s || c.status === s).length ?? 0

  const filter = (
    <div className="segmented" role="group" aria-label="Filter by status">
      {[undefined, ...STATUSES].map((s) => (
        <button
          type="button"
          key={s ?? 'all'}
          aria-pressed={(status ?? undefined) === s}
          onClick={() => setParams(s ? { status: s } : {})}
        >
          {s ? STATUS_LABEL[s] : 'All'}
          <span className="count">{count(s)}</span>
        </button>
      ))}
    </div>
  )

  return (
    <main>
      <div className="page-head">
        <h1>Contacts</h1>
        <span className="spacer" />
        <button type="button" className="btn primary" onClick={() => setEditing('new')}>
          <Plus size={16} aria-hidden /> Add contact
        </button>
      </div>
      {shown && (
        <DataTable
          data={shown}
          columns={contactColumns}
          noun="contacts"
          tools={filter}
          onOpen={(c) => navigate(`/contacts/${c.id}`)}
          onEdit={setEditing}
          onDelete={setDeleting}
          onAdd={() => setEditing('new')}
          addLabel="Add contact"
        />
      )}
      <RecordDialog
        open={editing !== null}
        onOpenChange={() => setEditing(null)}
        title={editing === 'new' ? 'Add contact' : 'Edit contact'}
      >
        {editing && (
          <ContactForm
            contact={editing === 'new' ? undefined : editing}
            onDone={() => setEditing(null)}
          />
        )}
      </RecordDialog>
      <ConfirmDelete kind="contact" record={deleting} onClose={() => setDeleting(null)} />
    </main>
  )
}
