import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Dialog } from 'radix-ui'
import { useState, type ReactNode } from 'react'
import { ApiError } from '../api'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: ReactNode
}

/** A centred dialog holding a form. */
export function RecordDialog({ open, onOpenChange, title, description, children }: Props) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          className="dialog"
          onOpenAutoFocus={(e) => {
            // A form marks the field to start in with data-autofocus; otherwise Radix focuses the first one.
            const field = (e.currentTarget as HTMLElement).querySelector<HTMLElement>(
              '[data-autofocus]',
            )
            if (!field) return
            e.preventDefault()
            field.focus()
          }}
        >
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description className={description ? 'lead' : 'sr-only'}>
            {description ?? `${title}. Fields marked Required must be filled in.`}
          </Dialog.Description>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

type FieldProps = {
  label: string
  name: string
  required?: boolean
  errors: Record<string, string>
  children: ReactNode
}

/** A labelled form field with its error message from the server. */
export function Field({ label, name, required, errors, children }: FieldProps) {
  const error = errors[name]
  return (
    <div className={`field${error ? ' invalid' : ''}`}>
      <label htmlFor={`f-${name}`}>
        {label}
        {required && <small>Required</small>}
      </label>
      {children}
      {error && (
        <span className="error" id={`f-${name}-error`}>
          {error}
        </span>
      )}
    </div>
  )
}

/**
 * Saves a record and refreshes every query, since records link to each other.
 * Field errors from a 422 response come back in `errors`.
 */
export function useSave<T>(
  save: (body: Record<string, unknown>) => Promise<T>,
  onSaved: (saved: T) => void,
  /** Fields that must be filled in; checked here first so a missing one never reaches the server. */
  required: string[] = [],
) {
  const queryClient = useQueryClient()
  const [errors, setErrors] = useState<Record<string, string>>({})
  const mutation = useMutation({
    mutationFn: save,
    onSuccess: async (saved) => {
      setErrors({})
      await queryClient.invalidateQueries()
      onSaved(saved)
    },
    onError: (e) =>
      setErrors(e instanceof ApiError ? { '': e.message, ...e.fields } : { '': String(e) }),
  })
  function submit(body: Record<string, unknown>) {
    const missing = required.filter(
      (f) => body[f] === null || body[f] === undefined || String(body[f]).trim() === '',
    )
    if (missing.length) return setErrors(Object.fromEntries(missing.map((f) => [f, 'Required'])))
    mutation.mutate(body)
  }
  return { save: submit, saving: mutation.isPending, errors }
}

export function FormActions({
  saving,
  onCancel,
  label = 'Save',
}: {
  saving: boolean
  onCancel: () => void
  label?: string
}) {
  return (
    <div className="dialog-actions">
      <button type="button" className="btn plain" onClick={onCancel}>
        Cancel
      </button>
      <button type="submit" className="btn primary" disabled={saving}>
        {saving ? 'Saving…' : label}
      </button>
    </div>
  )
}

/** The form-level error: one not tied to a field shown on the form. */
export function FormError({
  errors,
  fields,
}: {
  errors: Record<string, string>
  fields: string[]
}) {
  const shown = Object.keys(errors).some((k) => k && fields.includes(k))
  return !shown && errors[''] ? (
    <p className="form-error" role="alert">
      {errors['']}
    </p>
  ) : null
}

/** Form text as the API wants it: trimmed, and null when empty. */
export function text(form: FormData, name: string): string | null {
  const v = String(form.get(name) ?? '').trim()
  return v === '' ? null : v
}

export function id(form: FormData, name: string): number | null {
  const v = form.get(name)
  return v ? Number(v) : null
}
