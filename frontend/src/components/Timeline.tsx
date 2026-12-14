import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, FileText, Mail, Pencil, Phone, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { api, type Activity } from '../api'
import { formatDate, formatDateTime } from '../format'
import { ActivityForm } from './ActivityForm'
import { who } from './AddedBy'
import { OverdueTag } from './Badges'
import { ConfirmDelete } from './ConfirmDelete'
import { RecordDialog } from './RecordDialog'

export const ACTIVITY_ICON = { note: FileText, call: Phone, email: Mail, stage_change: ArrowRight }

/** Mark a follow-up done or not done. */
export function useToggleDone() {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (a: Activity) => api.patch(`/activities/${a.id}`, { done: !a.done }),
    onSettled: () => queryClient.invalidateQueries(),
  })
  return {
    toggle: (a: Activity) => mutation.mutate(a),
    /** The box shows the new state while it saves. */
    isChecked: (a: Activity) => a.done !== (mutation.isPending && mutation.variables?.id === a.id),
  }
}

type Props = {
  entries: Activity[]
  /** Where new activities are logged. */
  link: { contact_id: number } | { deal_id: number }
  /** Show which deal an entry belongs to (on a contact's page). */
  showDeal?: boolean
}

/** A record's history, newest first, with a form to log a new activity. */
export function Timeline({ entries, link, showDeal }: Props) {
  const [logging, setLogging] = useState(false)
  const [editing, setEditing] = useState<Activity | null>(null)
  const [deleting, setDeleting] = useState<Activity | null>(null)
  const { toggle, isChecked } = useToggleDone()

  return (
    <section className="panel" aria-labelledby="timeline-title">
      <div className="panel-head">
        <h2 id="timeline-title">Timeline</h2>
        <button type="button" className="btn primary" onClick={() => setLogging(true)}>
          <Plus size={16} aria-hidden /> Log activity
        </button>
      </div>
      {entries.length === 0 && (
        <p className="empty">
          Nothing logged yet. Log a note, call or email to start the timeline.
        </p>
      )}
      <ol className="timeline" style={{ listStyle: 'none', padding: 0 }}>
        {entries.map((a) => {
          const Icon = ACTIVITY_ICON[a.type]
          return (
            <li className="entry" key={a.id} data-testid="timeline-entry">
              <span className={`ic ${a.type}`} aria-hidden>
                <Icon size={15} />
              </span>
              <div>
                <div>{a.description}</div>
                <div className="meta">
                  <span>
                    {formatDateTime(a.happened_at)} · {who(a.created_by)}
                  </span>
                  {showDeal && a.deal_id && <Link to={`/deals/${a.deal_id}`}>{a.deal_name}</Link>}
                  {a.follow_up_date && (
                    <label className={`follow${a.overdue ? ' overdue' : ''}`}>
                      <input
                        type="checkbox"
                        className="check"
                        checked={isChecked(a)}
                        onChange={() => toggle(a)}
                      />
                      Follow up {formatDate(a.follow_up_date)}
                      {a.done ? ' (done)' : ''}
                      <OverdueTag overdue={a.overdue} />
                    </label>
                  )}
                </div>
              </div>
              {a.type !== 'stage_change' && (
                <span>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Edit activity: ${a.description}`}
                    onClick={() => setEditing(a)}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    aria-label={`Delete activity: ${a.description}`}
                    onClick={() => setDeleting(a)}
                  >
                    <Trash2 size={15} />
                  </button>
                </span>
              )}
            </li>
          )
        })}
      </ol>
      <RecordDialog open={logging} onOpenChange={setLogging} title="Log activity">
        <ActivityForm link={link} onDone={() => setLogging(false)} />
      </RecordDialog>
      <RecordDialog
        open={editing !== null}
        onOpenChange={() => setEditing(null)}
        title="Edit activity"
      >
        {editing && <ActivityForm activity={editing} onDone={() => setEditing(null)} />}
      </RecordDialog>
      <ConfirmDelete
        kind="activity"
        record={deleting && { id: deleting.id, name: deleting.description }}
        onClose={() => setDeleting(null)}
      />
    </section>
  )
}
