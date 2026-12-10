import { api, type Organization } from '../api'
import { Field, FormActions, FormError, text, useSave } from '../components/RecordDialog'

type Props = { organization?: Organization; onDone: (saved?: Organization) => void }

export function OrganizationForm({ organization: o, onDone }: Props) {
  const { save, saving, errors } = useSave<Organization>(
    (body) => (o ? api.patch(`/organizations/${o.id}`, body) : api.post('/organizations', body)),
    onDone,
    ['name'],
  )

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    save({
      name: String(form.get('name') ?? ''),
      industry: text(form, 'industry'),
      website: text(form, 'website'),
      notes: text(form, 'notes'),
    })
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <Field label="Name" name="name" required errors={errors}>
        <input id="f-name" name="name" defaultValue={o?.name} data-autofocus />
      </Field>
      <div className="row">
        <Field label="Industry" name="industry" errors={errors}>
          <input id="f-industry" name="industry" defaultValue={o?.industry ?? ''} />
        </Field>
        <Field label="Website" name="website" errors={errors}>
          <input
            id="f-website"
            name="website"
            defaultValue={o?.website ?? ''}
            placeholder="example.com"
          />
        </Field>
      </div>
      <Field label="Notes" name="notes" errors={errors}>
        <textarea id="f-notes" name="notes" defaultValue={o?.notes ?? ''} />
      </Field>
      <FormError errors={errors} fields={['name', 'industry', 'website', 'notes']} />
      <FormActions
        saving={saving}
        onCancel={() => onDone()}
        label={o ? 'Save' : 'Add organization'}
      />
    </form>
  )
}
