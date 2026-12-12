// The three record pages: an organization, a contact and a deal, each with its linked records.
import { useQuery } from '@tanstack/react-query'
import { Pencil, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api, type ContactDetail, type DealDetail, type OrganizationDetail } from '../api'
import { AddedBy } from '../components/AddedBy'
import { LateTag, StageBadge, StatusBadge } from '../components/Badges'
import { ConfirmDelete, type DeleteKind } from '../components/ConfirmDelete'
import { DataTable } from '../components/DataTable'
import { RecordDialog } from '../components/RecordDialog'
import { Timeline } from '../components/Timeline'
import { ContactForm } from '../forms/ContactForm'
import { DealForm } from '../forms/DealForm'
import { OrganizationForm } from '../forms/OrganizationForm'
import { formatDate, money } from '../format'
import { contactColumns } from './Contacts'
import { dealColumns } from './Deals'

type ShellProps = {
  kind: DeleteKind
  list: { to: string; label: string }
  record: { id: number; name: string; created_by: string | null; updated_by: string | null }
  badges?: ReactNode
  form: (done: () => void) => ReactNode
  children: ReactNode
}

/** Page header with edit and delete, shared by the record pages. */
function RecordShell({ kind, list, record, badges, form, children }: ShellProps) {
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  return (
    <main>
      <Link to={list.to} className="crumb">
        {list.label}
      </Link>
      <div className="page-head">
        <h1>{record.name}</h1>
        {badges}
        <span className="spacer" />
        <button type="button" className="btn" onClick={() => setEditing(true)}>
          <Pencil size={15} aria-hidden /> Edit {kind}
        </button>
        <button type="button" className="btn" onClick={() => setDeleting(true)}>
          <Trash2 size={15} aria-hidden /> Delete {kind}
        </button>
      </div>
      <AddedBy created_by={record.created_by} updated_by={record.updated_by} />
      {children}
      <RecordDialog open={editing} onOpenChange={setEditing} title={`Edit ${kind}`}>
        {editing && form(() => setEditing(false))}
      </RecordDialog>
      <ConfirmDelete
        kind={kind}
        record={deleting ? record : null}
        onClose={() => setDeleting(false)}
        onDeleted={() => navigate(list.to)}
      />
    </main>
  )
}

function Facts({ items }: { items: [string, ReactNode, boolean?][] }) {
  return (
    <dl className="facts">
      {items.map(([label, value, big]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd className={big ? 'big' : undefined}>
            {value || <span className="muted">Not set</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function useRecord<T>(path: string) {
  const { id } = useParams()
  return useQuery({ queryKey: [path, id], queryFn: () => api.get<T>(`/${path}/${id}`) })
}

function NotFound({ what, to }: { what: string; to: string }) {
  return (
    <main className="empty">
      <span>This {what} does not exist. It may have been deleted.</span>
      <Link to={to}>Back to {what}s</Link>
    </main>
  )
}

export function OrganizationPage() {
  const navigate = useNavigate()
  const { data: o, isError } = useRecord<OrganizationDetail>('organizations')
  if (isError) return <NotFound what="organization" to="/organizations" />
  if (!o) return null
  return (
    <RecordShell
      kind="organization"
      list={{ to: '/organizations', label: 'Organizations' }}
      record={o}
      form={(done) => <OrganizationForm organization={o} onDone={done} />}
    >
      <div className="record">
        <section className="panel">
          <Facts
            items={[
              ['Industry', o.industry],
              [
                'Website',
                o.website && (
                  <a
                    href={o.website.startsWith('http') ? o.website : `https://${o.website}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {o.website}
                  </a>
                ),
              ],
              ['Notes', o.notes],
            ]}
          />
        </section>
        <div className="side">
          <section aria-labelledby="org-contacts">
            <h2 id="org-contacts" style={{ fontSize: 17, marginBottom: 8 }}>
              Contacts
            </h2>
            <DataTable
              data={o.contacts}
              columns={contactColumns.slice(0, 2).concat(contactColumns.slice(3))}
              noun="contacts"
              search={false}
              onOpen={(c) => navigate(`/contacts/${c.id}`)}
            />
          </section>
          <section aria-labelledby="org-deals">
            <h2 id="org-deals" style={{ fontSize: 17, marginBottom: 8 }}>
              Deals
            </h2>
            <DataTable
              data={o.deals}
              columns={dealColumns.filter((c) => c.id !== 'organization')}
              noun="deals"
              search={false}
              onOpen={(d) => navigate(`/deals/${d.id}`)}
            />
          </section>
        </div>
      </div>
    </RecordShell>
  )
}

export function ContactPage() {
  const { data: c, isError } = useRecord<ContactDetail>('contacts')
  if (isError) return <NotFound what="contact" to="/contacts" />
  if (!c) return null
  return (
    <RecordShell
      kind="contact"
      list={{ to: '/contacts', label: 'Contacts' }}
      record={c}
      badges={<StatusBadge status={c.status} />}
      form={(done) => <ContactForm contact={c} onDone={done} />}
    >
      <div className="record">
        <div className="side">
          <section className="panel">
            <Facts
              items={[
                [
                  'Organization',
                  c.organization_id && (
                    <Link to={`/organizations/${c.organization_id}`}>{c.organization_name}</Link>
                  ),
                ],
                ['Job title', c.job_title],
                ['Email', c.email && <a href={`mailto:${c.email}`}>{c.email}</a>],
                ['Phone', c.phone && <span className="num">{c.phone}</span>],
              ]}
            />
          </section>
          <section className="panel" aria-labelledby="contact-deals">
            <h2 id="contact-deals" style={{ marginBottom: 8 }}>
              Deals as main contact
            </h2>
            {c.deals.length === 0 && <p className="muted">None yet.</p>}
            <div className="link-list">
              {c.deals.map((d) => (
                <div key={d.id}>
                  <Link to={`/deals/${d.id}`}>{d.name}</Link>
                  <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span className="num">{money(d.value)}</span>
                    <StageBadge stage={d.stage} />
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
        <Timeline entries={c.timeline} link={{ contact_id: c.id }} showDeal />
      </div>
    </RecordShell>
  )
}

export function DealPage() {
  const { data: d, isError } = useRecord<DealDetail>('deals')
  if (isError) return <NotFound what="deal" to="/deals" />
  if (!d) return null
  return (
    <RecordShell
      kind="deal"
      list={{ to: '/deals', label: 'Deals' }}
      record={d}
      badges={
        <>
          <StageBadge stage={d.stage} />
          <LateTag late={d.late} />
        </>
      }
      form={(done) => <DealForm deal={d} onDone={done} />}
    >
      <div className="record">
        <section className="panel">
          <Facts
            items={[
              ['Value', <span className="num">{money(d.value)}</span>, true],
              ['Probability of close', <span className="num">{d.probability}%</span>],
              ['Expected revenue', <span className="num">{money(d.expected_revenue)}</span>],
              [
                'Close date',
                d.close_date && (
                  <span className={d.late ? 'late-date' : undefined}>
                    {formatDate(d.close_date)}
                  </span>
                ),
              ],
              [
                'Organization',
                d.organization_id && (
                  <Link to={`/organizations/${d.organization_id}`}>{d.organization_name}</Link>
                ),
              ],
              [
                'Main contact',
                d.contact_id && <Link to={`/contacts/${d.contact_id}`}>{d.contact_name}</Link>,
              ],
            ]}
          />
        </section>
        <Timeline entries={d.timeline} link={{ deal_id: d.id }} />
      </div>
    </RecordShell>
  )
}
