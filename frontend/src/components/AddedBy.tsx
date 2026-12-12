type Who = string | null

/** A person's name, or "Sample data" for records the seed made (spec decision 22). */
export const who = (name: Who) => name ?? 'Sample data'

/** Who added a record and who last changed it, shown under its title (R44). */
export function AddedBy({ created_by, updated_by }: { created_by: Who; updated_by: Who }) {
  return (
    <p className="added-by">
      Added by {who(created_by)} · Last changed by {who(updated_by)}
    </p>
  )
}
