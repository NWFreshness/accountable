import { useQuery } from '@tanstack/react-query'
import { api, STATUSES, type Contact, type Organization } from '../api'
import { Field, FormActions, FormError, id, text, useSave } from '../components/RecordDialog'
import { STATUS_LABEL } from '../format'

type Props = { contact?: Contact; organizationId?: number; onDone: (saved?: Contact) => void }

export function ContactForm({ contact: c, organizationId, onDone }: Props) {
  const orgs = useQuery({ queryKey: ['organizations'], queryFn: () => api.get<Organization[]>('/organizations') })
  const { save, saving, errors } = useSave<Contact>(
    (body) => (c ? api.patch(`/contacts/${c.id}`, body) : api.post('/contacts', body)),
    onDone,
    ['name', 'status'],
  )

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    save({
      name: String(form.get('name') ?? ''),
      status: form.get('status'),
      job_title: text(form, 'job_title'),
      organization_id: id(form, 'organization_id'),
      email: text(form, 'email'),
      phone: text(form, 'phone'),
    })
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="row">
        <Field label="Name" name="name" required errors={errors}>
          <input id="f-name" name="name" defaultValue={c?.name} autoFocus />
        </Field>
        <Field label="Status" name="status" required errors={errors}>
          <select id="f-status" name="status" defaultValue={c?.status ?? 'lead'}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="row">
        <Field label="Job title" name="job_title" errors={errors}>
          <input id="f-job_title" name="job_title" defaultValue={c?.job_title ?? ''} />
        </Field>
        <Field label="Organization" name="organization_id" errors={errors}>
          {/* key: remount once the list arrives, so the saved organization shows as selected */}
          <select
            key={orgs.data ? 'loaded' : 'loading'}
            id="f-organization_id"
            name="organization_id"
            defaultValue={c?.organization_id ?? organizationId ?? ''}
          >
            <option value="">No organization</option>
            {orgs.data?.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="row">
        <Field label="Email" name="email" errors={errors}>
          <input id="f-email" name="email" type="email" defaultValue={c?.email ?? ''} />
        </Field>
        <Field label="Phone" name="phone" errors={errors}>
          <input id="f-phone" name="phone" type="tel" defaultValue={c?.phone ?? ''} />
        </Field>
      </div>
      <FormError errors={errors} fields={['name', 'status', 'job_title', 'organization_id', 'email', 'phone']} />
      <FormActions saving={saving} onCancel={() => onDone()} label={c ? 'Save' : 'Add contact'} />
    </form>
  )
}
