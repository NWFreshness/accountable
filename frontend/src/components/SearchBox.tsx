import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Building2, DollarSign, Search, Users, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { search, type SearchResults, type Stage } from '../api'
import { StageBadge } from './Badges'

type Result = { key: string; to: string; name: string; organization?: string | null; stage?: Stage }

const GROUPS: { kind: keyof SearchResults; label: string; icon: LucideIcon }[] = [
  { kind: 'organizations', label: 'Organizations', icon: Building2 },
  { kind: 'contacts', label: 'Contacts', icon: Users },
  { kind: 'deals', label: 'Deals', icon: DollarSign },
]

/** The top-bar search (R46, R47): a combobox whose dropdown lists matches grouped by kind. */
export function SearchBox() {
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const navigate = useNavigate()
  const id = useId()

  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 200)
    return () => clearTimeout(timer)
  }, [text])

  const { data, isError } = useQuery({
    queryKey: ['search', q],
    queryFn: ({ signal }) => search(q, signal),
    enabled: q !== '',
    placeholderData: keepPreviousData,
  })

  const groups = GROUPS.map((g) => ({
    ...g,
    results: (data?.[g.kind] ?? []).map((r): Result => ({
      ...r,
      key: `${g.kind}-${r.id}`,
      to: `/${g.kind}/${r.id}`,
    })),
  })).filter((g) => g.results.length > 0)
  const results = groups.flatMap((g) => g.results)
  const shown = open && text.trim() !== '' && q !== '' && (isError || data !== undefined)
  const optionId = (i: number) => `${id}-option-${i}`

  const go = (r: Result | undefined) => {
    if (!r) return
    navigate(r.to)
    setText('')
    setQ('')
    setOpen(false)
    setActive(-1)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setOpen(true)
      const step = e.key === 'ArrowDown' ? 1 : -1
      setActive((i) => Math.min(Math.max(i + step, 0), results.length - 1))
    } else if (e.key === 'Enter' && shown) {
      e.preventDefault()
      go(results[active] ?? results[0])
    } else if (e.key === 'Escape') {
      setOpen(false)
      setActive(-1)
    }
  }

  let index = 0
  return (
    <div className="search">
      <Search size={16} aria-hidden />
      <input
        className="search-input"
        type="text"
        role="combobox"
        aria-label="Search"
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={`${id}-list`}
        aria-activedescendant={shown && active >= 0 ? optionId(active) : undefined}
        placeholder="Search"
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setOpen(true)
          setActive(-1)
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
      />
      {shown && (
        <div className="search-list" role="listbox" id={`${id}-list`} aria-label="Search results">
          {isError ? (
            <p className="search-note">Search isn't working right now. Try again.</p>
          ) : results.length === 0 ? (
            <p className="search-note">No organizations, contacts or deals match '{q}'.</p>
          ) : (
            groups.map(({ kind, label, icon: Icon, results: rows }) => (
              <div key={kind} className="search-group" role="group" aria-label={label}>
                <div aria-hidden>{label}</div>
                {rows.map((r) => {
                  const i = index++
                  return (
                    <div
                      key={r.key}
                      id={optionId(i)}
                      className="search-option"
                      role="option"
                      aria-selected={i === active}
                      // Focus stays in the box (aria-activedescendant); a screen reader may still focus an option.
                      tabIndex={-1}
                      // Keep focus in the box, so its blur does not close the list before the click.
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => go(r)}
                      onKeyDown={(e) => e.key === 'Enter' && go(r)}
                    >
                      <Icon size={16} aria-hidden />
                      {r.name}
                      {r.organization && <small>{r.organization}</small>}
                      {r.stage && <StageBadge stage={r.stage} />}
                    </div>
                  )
                })}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
