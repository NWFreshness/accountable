import {
  createSortedRowModel,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import type { ColumnDef, RowData } from '@tanstack/react-table'
import { ArrowDown, ArrowUp, Pencil, Search, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns,
})

export type Column<T extends RowData> = ColumnDef<typeof features, T> & {
  /** text: what the cell shows, for search, when it differs from the stored value ("$48,000" for 48000). */
  meta?: { right?: boolean; text?: (row: T) => string }
}

type Props<T extends { id: number; name: string }> = {
  data: T[]
  columns: Column<T>[]
  /** What the rows are, for the search box and empty states: "organizations". */
  noun: string
  onOpen?: (row: T) => void
  onEdit?: (row: T) => void
  onDelete?: (row: T) => void
  onAdd?: () => void
  addLabel?: string
  /** Extra controls beside the search box, such as a status filter. */
  tools?: ReactNode
  search?: boolean
}

/** A searchable, sortable table with edit and delete on each row. */
export function DataTable<T extends { id: number; name: string }>({
  data,
  columns,
  noun,
  onOpen,
  onEdit,
  onDelete,
  onAdd,
  addLabel,
  tools,
  search = true,
}: Props<T>) {
  const [globalFilter, setGlobalFilter] = useState('')
  const table = useTable({
    features,
    columns,
    data,
    getRowId: (row: T) => String(row.id),
  })
  // Search matches what each cell shows, and the stored value too, so "$48,000" and "48000" both find a deal.
  const query = globalFilter.trim().toLowerCase()
  const rows = table.getRowModel().rows.filter(
    (row) =>
      !query ||
      row.getAllCells().some((cell) => {
        const shown = (cell.column.columnDef as Column<T>).meta?.text?.(row.original) ?? ''
        return `${shown} ${cell.getValue() ?? ''}`.toLowerCase().includes(query)
      }),
  )
  const actions = Boolean(onEdit || onDelete)

  return (
    <div>
      {(search || tools) && (
        <div className="page-head" style={{ marginBottom: 14 }}>
          {search && (
            <label className="search">
              <Search size={16} aria-hidden />
              <span className="sr-only">Search {noun}</span>
              <input
                type="search"
                placeholder={`Search ${noun}`}
                value={globalFilter}
                onChange={(e) => setGlobalFilter(e.target.value)}
              />
            </label>
          )}
          {tools}
        </div>
      )}
      <div className="panel table-panel">
        <table className="data">
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const sorted = header.column.getIsSorted()
                  const right = (header.column.columnDef as Column<T>).meta?.right
                  return (
                    <th
                      key={header.id}
                      className={right ? 'right' : undefined}
                      aria-sort={
                        sorted === 'asc'
                          ? 'ascending'
                          : sorted === 'desc'
                            ? 'descending'
                            : undefined
                      }
                    >
                      <button type="button" onClick={header.column.getToggleSortingHandler()}>
                        <table.FlexRender header={header} />
                        {sorted === 'asc' && <ArrowUp size={13} aria-hidden />}
                        {sorted === 'desc' && <ArrowDown size={13} aria-hidden />}
                      </button>
                    </th>
                  )
                })}
                {actions && (
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                )}
              </tr>
            ))}
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} onClick={() => onOpen?.(row.original)}>
                {row.getAllCells().map((cell, i) => (
                  <td
                    key={cell.id}
                    className={
                      (cell.column.columnDef as Column<T>).meta?.right ? 'right' : undefined
                    }
                  >
                    {i === 0 && onOpen ? (
                      // The first cell is a button too, so the record opens from the keyboard.
                      <button
                        type="button"
                        className="row-open"
                        onClick={(e) => {
                          e.stopPropagation()
                          onOpen(row.original)
                        }}
                      >
                        <table.FlexRender cell={cell} />
                      </button>
                    ) : (
                      <table.FlexRender cell={cell} />
                    )}
                  </td>
                ))}
                {actions && (
                  <td className="actions" onClick={(e) => e.stopPropagation()}>
                    <span className="row-actions">
                      {onEdit && (
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Edit ${row.original.name}`}
                          onClick={() => onEdit(row.original)}
                        >
                          <Pencil size={16} />
                        </button>
                      )}
                      {onDelete && (
                        <button
                          type="button"
                          className="icon-btn danger"
                          aria-label={`Delete ${row.original.name}`}
                          onClick={() => onDelete(row.original)}
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </span>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <div className="empty">
            {globalFilter ? (
              <>
                <span>
                  No {noun} match “{globalFilter}”.
                </span>
                <button type="button" className="btn" onClick={() => setGlobalFilter('')}>
                  Clear search
                </button>
              </>
            ) : (
              <>
                <span>No {noun} yet.</span>
                {onAdd && (
                  <button type="button" className="btn primary" onClick={onAdd}>
                    {addLabel}
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
