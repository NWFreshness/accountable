import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api, STAGES, type Contact, type Deal, type Organization, type Stage } from '../api'
import { Field, FormActions, FormError, id, useSave } from '../components/RecordDialog'

/** Each stage's usual probability of close, shown as the hint for a new deal. */
export const STAGE_PROBABILITY: Record<Stage, number> = {
  New: 10,
  Qualified: 25,
  Proposal: 50,
  Negotiation: 75,
  Won: 100,
  Lost: 0,
}

type Props = {
  deal?: Deal
  stage?: Stage
  onDone: (saved?: Deal) => void
}

export function DealForm({ deal: d, stage, onDone }: Props) {
  const [chosenStage, setChosenStage] = useState<Stage>(d?.stage ?? stage ?? 'New')
  const { save, saving, errors } = useSave<Deal>(
    (body) => (d ? api.patch(`/deals/${d.id}`, body) : api.post('/deals', body)),
    onDone,
    ['name', 'stage', 'value'],
  )

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const number = (name: string) => {
      const v = String(form.get(name) ?? '').trim()
      return v === '' ? null : Number(v)
    }
    const probability = number('probability')
    save({
      name: String(form.get('name') ?? ''),
      stage: form.get('stage'),
      value: number('value'),
      // Left empty, the deal takes its stage's usual probability.
      ...(probability === null ? {} : { probability }),
      close_date: form.get('close_date') || null,
      organization_id: id(form, 'organization_id'),
      contact_id: id(form, 'contact_id'),
    })
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <Field label="Name" name="name" required errors={errors}>
        <input id="f-name" name="name" defaultValue={d?.name} data-autofocus />
      </Field>
      <div className="row">
        <Field label="Value (USD)" name="value" required errors={errors}>
          <input id="f-value" name="value" type="number" min={0} step={1} defaultValue={d?.value} />
        </Field>
        <Field label="Stage" name="stage" required errors={errors}>
          <select
            id="f-stage"
            name="stage"
            value={chosenStage}
            onChange={(e) => setChosenStage(e.target.value as Stage)}
          >
            {STAGES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
      </div>
      <div className="row">
        <Field label="Probability of close (%)" name="probability" errors={errors}>
          <input
            id="f-probability"
            name="probability"
            type="number"
            min={0}
            max={100}
            defaultValue={d?.probability}
            placeholder={`${STAGE_PROBABILITY[chosenStage]} for ${chosenStage}`}
          />
        </Field>
        <Field label="Close date" name="close_date" errors={errors}>
          <input
            id="f-close_date"
            name="close_date"
            type="date"
            defaultValue={d?.close_date ?? ''}
          />
        </Field>
      </div>
      <LinkFields deal={d} errors={errors} />
      {d && chosenStage !== d.stage && (
        <p className="muted" style={{ fontSize: 13 }}>
          Moving to {chosenStage} sets the probability to {STAGE_PROBABILITY[chosenStage]}%, unless
          you change it here.
        </p>
      )}
      <FormError
        errors={errors}
        fields={[
          'name',
          'value',
          'stage',
          'probability',
          'close_date',
          'organization_id',
          'contact_id',
        ]}
      />
      <FormActions saving={saving} onCancel={() => onDone()} label={d ? 'Save' : 'Add deal'} />
    </form>
  )
}

/** The deal's organization and main contact, chosen from lists loaded here. */
function LinkFields({ deal: d, errors }: { deal?: Deal; errors: Record<string, string> }) {
  const orgs = useQuery({
    queryKey: ['organizations'],
    queryFn: () => api.get<Organization[]>('/organizations'),
  })
  const contacts = useQuery({
    queryKey: ['contacts'],
    queryFn: () => api.get<Contact[]>('/contacts'),
  })
  // key: remount once both lists arrive, so the saved choices show as selected
  const loaded = orgs.data && contacts.data ? 'loaded' : 'loading'
  return (
    <div className="row">
      <Field label="Organization" name="organization_id" errors={errors}>
        <select
          key={loaded}
          id="f-organization_id"
          name="organization_id"
          defaultValue={d?.organization_id ?? ''}
        >
          <option value="">No organization</option>
          {orgs.data?.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Main contact" name="contact_id" errors={errors}>
        <select key={loaded} id="f-contact_id" name="contact_id" defaultValue={d?.contact_id ?? ''}>
          <option value="">No main contact</option>
          {contacts.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.organization_name ? `, ${c.organization_name}` : ''}
            </option>
          ))}
        </select>
      </Field>
    </div>
  )
}
