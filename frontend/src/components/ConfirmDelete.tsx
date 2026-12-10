import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertDialog } from 'radix-ui'
import { api } from '../api'
import { plural } from '../format'

export type DeleteKind = 'organization' | 'contact' | 'deal' | 'activity'

type Impact = { contacts?: number; deals?: number; activities?: number }

const PATH: Record<DeleteKind, string> = {
  organization: '/organizations',
  contact: '/contacts',
  deal: '/deals',
  activity: '/activities',
}

/** What deleting a record does to the records linked to it, in the words of the spec (R14). */
export function impactText(kind: DeleteKind, impact: Impact | undefined): string {
  if (!impact) return kind === 'activity' ? 'This cannot be undone.' : 'Checking linked records…'
  const n = (count = 0, word: string, many?: string) => plural(count, word, many)
  switch (kind) {
    case 'organization':
      return `Its ${n(impact.contacts, 'contact')} and ${n(impact.deals, 'deal')} will be kept, with no organization.`
    case 'contact':
      return `Their ${n(impact.activities, 'activity', 'activities')} will be deleted. ${capital(n(impact.deals, 'deal'))} will be kept, with no main contact.`
    case 'deal':
      return `Its ${n(impact.activities, 'activity', 'activities')} will be deleted.`
    default:
      return 'This cannot be undone.'
  }
}

const capital = (s: string) => s[0].toUpperCase() + s.slice(1)

type Props = {
  kind: DeleteKind
  record: { id: number; name: string } | null
  onClose: () => void
  onDeleted?: () => void
}

/** Asks before deleting, and says what will happen to linked records. */
export function ConfirmDelete({ kind, record, onClose, onDeleted }: Props) {
  const queryClient = useQueryClient()
  const impact = useQuery({
    queryKey: ['delete-impact', kind, record?.id],
    queryFn: () => api.get<Impact>(`${PATH[kind]}/${record!.id}/delete-impact`),
    enabled: record !== null && kind !== 'activity',
    gcTime: 0,
  })
  const remove = useMutation({
    mutationFn: () => api.del(`${PATH[kind]}/${record!.id}`),
    onSuccess: async () => {
      // The deleted record's own queries would only 404 now, so drop them rather than refetch.
      queryClient.removeQueries({ queryKey: ['delete-impact'] })
      queryClient.removeQueries({ queryKey: [PATH[kind].slice(1), String(record!.id)] })
      onClose()
      onDeleted?.()
      await queryClient.invalidateQueries()
    },
  })

  return (
    <AlertDialog.Root
      open={record !== null}
      onOpenChange={(open) => {
        if (open) return
        remove.reset() // a failed delete's error must not show for the next record
        onClose()
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="overlay" />
        <AlertDialog.Content className="dialog">
          <AlertDialog.Title>
            Delete {kind === 'activity' ? 'this activity' : record?.name}?
          </AlertDialog.Title>
          <AlertDialog.Description className="lead">
            {impactText(kind, impact.data)}
          </AlertDialog.Description>
          {remove.isError && (
            <p className="form-error" role="alert">
              {String(remove.error.message)}
            </p>
          )}
          <div className="dialog-actions">
            <AlertDialog.Cancel className="btn plain">Cancel</AlertDialog.Cancel>
            <button
              type="button"
              className="btn danger"
              disabled={remove.isPending || (kind !== 'activity' && !impact.data)}
              onClick={() => remove.mutate()}
            >
              Delete {kind}
            </button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
