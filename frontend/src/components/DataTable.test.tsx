import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DataTable, type Column } from './DataTable'

type Row = { id: number; name: string; city: string; value: number }
const data: Row[] = [
  { id: 1, name: 'Acme', city: 'Leeds', value: 300 },
  { id: 2, name: 'Bolt', city: 'York', value: 100 },
  { id: 3, name: 'Crane', city: 'Bath', value: 200 },
]
const columns: Column<Row>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'city', header: 'City' },
  {
    accessorKey: 'value',
    header: 'Value',
    meta: { right: true, text: (r) => '$' + r.value.toLocaleString('en-US') },
  },
]

const names = () =>
  within(screen.getAllByRole('rowgroup')[1])
    .queryAllByRole('row')
    .map((r) => within(r).getAllByRole('cell')[0].textContent)

describe('DataTable', () => {
  it('filters rows by any text as you type', async () => {
    render(<DataTable data={data} columns={columns} noun="companies" />)
    await userEvent.type(screen.getByPlaceholderText('Search companies'), 'york')
    expect(names()).toEqual(['Bolt'])
  })

  it('sorts by a heading and reverses on a second click', async () => {
    render(<DataTable data={data} columns={columns} noun="companies" />)
    const heading = screen.getByRole('button', { name: 'Value' })
    await userEvent.click(heading)
    const first = names()
    await userEvent.click(heading)
    const second = names()
    expect([first, second]).toContainEqual(['Bolt', 'Crane', 'Acme'])
    expect(second).toEqual([...first].reverse())
    expect(screen.getByRole('columnheader', { name: /Value/ })).toHaveAttribute('aria-sort')
  })

  it('says when a search matches nothing and clears it', async () => {
    render(<DataTable data={data} columns={columns} noun="companies" />)
    await userEvent.type(screen.getByPlaceholderText('Search companies'), 'zzz')
    expect(screen.getByText('No companies match “zzz”.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(names()).toHaveLength(3)
  })

  it('offers to add a record when there are none', async () => {
    const onAdd = vi.fn()
    render(
      <DataTable
        data={[]}
        columns={columns}
        noun="companies"
        onAdd={onAdd}
        addLabel="Add company"
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Add company' }))
    expect(onAdd).toHaveBeenCalled()
  })

  it('opens, edits and deletes rows', async () => {
    const onOpen = vi.fn()
    const onEdit = vi.fn()
    const onDelete = vi.fn()
    render(
      <DataTable
        data={data}
        columns={columns}
        noun="companies"
        onOpen={onOpen}
        onEdit={onEdit}
        onDelete={onDelete}
      />,
    )
    await userEvent.click(screen.getByText('Crane'))
    await userEvent.click(screen.getByRole('button', { name: 'Edit Acme' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete Bolt' }))
    expect(onOpen).toHaveBeenCalledWith(data[2])
    expect(onEdit).toHaveBeenCalledWith(data[0])
    expect(onDelete).toHaveBeenCalledWith(data[1])
    expect(onOpen).toHaveBeenCalledTimes(1)
  })

  it('searches the text a cell shows as well as its stored value', async () => {
    render(
      <DataTable
        data={[...data, { id: 4, name: 'Delta', city: 'Hull', value: 48000 }]}
        columns={columns}
        noun="companies"
      />,
    )
    const box = screen.getByPlaceholderText('Search companies')
    await userEvent.type(box, '$48,000')
    expect(names()).toEqual(['Delta'])
    await userEvent.clear(box)
    await userEvent.type(box, '48000')
    expect(names()).toEqual(['Delta'])
  })

  it('opens a row from the keyboard', async () => {
    const onOpen = vi.fn()
    render(<DataTable data={data} columns={columns} noun="companies" onOpen={onOpen} />)
    screen.getByRole('button', { name: 'Bolt' }).focus()
    await userEvent.keyboard('{Enter}')
    expect(onOpen).toHaveBeenCalledWith(data[1])
    expect(onOpen).toHaveBeenCalledTimes(1)
  })
})
