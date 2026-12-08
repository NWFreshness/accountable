// Display formats. Money is whole US dollars, always with its $ sign.

export function money(n: number): string {
  return '$' + Math.round(n).toLocaleString('en-US')
}

/** $1.67M, $844k, $950: for chart labels where space is short. */
export function shortMoney(n: number): string {
  if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M'
  if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'k'
  return money(n)
}

/** A YYYY-MM-DD date as a local date, so it never shifts a day with the time zone. */
export function parseDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function formatDate(iso: string | null, withYear = true): string {
  if (!iso) return ''
  return parseDate(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(withYear ? { year: 'numeric' } : {}),
  })
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso)
  return `${formatDate(iso)}, ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
}

/** Whole days from one YYYY-MM-DD date to another. */
export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((parseDate(toIso).getTime() - parseDate(fromIso).getTime()) / 864e5)
}

export function plural(n: number, word: string, many = word + 's'): string {
  return `${n} ${n === 1 ? word : many}`
}

export function daysLate(dueIso: string, todayIso: string): string {
  return `${plural(daysBetween(dueIso, todayIso), 'day')} late`
}

/** "Today", "Tomorrow", or the date, for a follow-up that is not overdue. */
export function dueLabel(dueIso: string, todayIso: string): string {
  const n = daysBetween(todayIso, dueIso)
  if (n === 0) return 'Today'
  if (n === 1) return 'Tomorrow'
  return formatDate(dueIso, false)
}

export function relativeTime(iso: string, now = new Date()): string {
  const then = new Date(iso)
  const minutes = Math.round((now.getTime() - then.getTime()) / 60000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${plural(minutes, 'minute')} ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24 && then.getDate() === now.getDate()) return `${plural(hours, 'hour')} ago`
  const days = daysBetween(toIsoDate(then), toIsoDate(now))
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return formatDate(iso, then.getFullYear() !== now.getFullYear())
}

export function toIsoDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** The value a datetime-local input wants: YYYY-MM-DDTHH:mm in local time. */
export function toInputDateTime(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${toIsoDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export const STATUS_LABEL = { lead: 'Lead', qualified: 'Qualified', customer: 'Customer' } as const
