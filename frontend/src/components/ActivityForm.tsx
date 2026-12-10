import { ACTIVITY_TYPES, api, type Activity, type ActivityType } from '../api'
import { toInputDateTime } from '../format'
import { Field, FormActions, FormError, useSave } from './RecordDialog'

const TYPE_LABEL: Record<ActivityType, string> = { note: 'Note', call: 'Call', email: 'Email' }

type Props = {
  /** The record a new activity is logged on. */
  link?: { contact_id: number } | { deal_id: number }
  /** The activity being edited. */
  activity?: Activity
  onDone: () => void
}

/** Log or edit a note, call or email, with an optional follow-up date. */
export function ActivityForm({ link, activity, onDone }: Props) {
  const { save, saving, errors } = useSave(
    (body) =>
      activity
        ? api.patch(`/activities/${activity.id}`, body)
        : api.post('/activities', { ...body, ...link }),
    onDone,
    ['type', 'description', 'happened_at'],
  )

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    save({
      type: form.get('type'),
      description: String(form.get('description') ?? ''),
      happened_at: form.get('happened_at') || null,
      follow_up_date: form.get('follow_up_date') || null,
    })
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <fieldset className="field" style={{ border: 0, padding: 0 }}>
        <legend className="sr-only">Type</legend>
        <div className="type-choice">
          {ACTIVITY_TYPES.map((t) => (
            <label key={t}>
              <input
                type="radio"
                name="type"
                value={t}
                defaultChecked={(activity?.type ?? 'note') === t}
              />
              {TYPE_LABEL[t]}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="What happened" name="description" required errors={errors}>
        <textarea
          id="f-description"
          name="description"
          defaultValue={activity?.description}
          data-autofocus
        />
      </Field>
      <div className="row">
        <Field label="When" name="happened_at" required errors={errors}>
          <input
            id="f-happened_at"
            name="happened_at"
            type="datetime-local"
            defaultValue={
              activity ? activity.happened_at.slice(0, 16) : toInputDateTime(new Date())
            }
          />
        </Field>
        <Field label="Follow up on" name="follow_up_date" errors={errors}>
          <input
            id="f-follow_up_date"
            name="follow_up_date"
            type="date"
            defaultValue={activity?.follow_up_date ?? ''}
          />
        </Field>
      </div>
      <FormError errors={errors} fields={['description', 'happened_at', 'follow_up_date']} />
      <FormActions saving={saving} onCancel={onDone} label={activity ? 'Save' : 'Log activity'} />
    </form>
  )
}
