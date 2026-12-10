import { describe, expect, it } from 'vitest'
import {
  daysBetween,
  daysLate,
  dueLabel,
  formatDate,
  money,
  relativeTime,
  shortMoney,
} from './format'

describe('money', () => {
  it('shows whole dollars with the $ sign and commas', () => {
    expect(money(1240000)).toBe('$1,240,000')
    expect(money(385575.4)).toBe('$385,575')
    expect(money(0)).toBe('$0')
  })

  it('shortens large figures for charts', () => {
    expect(shortMoney(1670000)).toBe('$1.67M')
    expect(shortMoney(2000000)).toBe('$2M')
    expect(shortMoney(843500)).toBe('$844k')
    expect(shortMoney(950)).toBe('$950')
  })
})

describe('dates', () => {
  it('formats a date without shifting it by time zone', () => {
    expect(formatDate('2026-12-08')).toBe('Dec 8, 2026')
    expect(formatDate('2026-12-08', false)).toBe('Dec 8')
    expect(formatDate(null)).toBe('')
  })

  it('counts days late with the right plural', () => {
    expect(daysBetween('2026-12-01', '2026-12-08')).toBe(7)
    expect(daysLate('2026-12-07', '2026-12-08')).toBe('1 day late')
    expect(daysLate('2026-12-05', '2026-12-08')).toBe('3 days late')
  })

  it('labels a due date as today, tomorrow or the date', () => {
    expect(dueLabel('2026-12-08', '2026-12-08')).toBe('Today')
    expect(dueLabel('2026-12-09', '2026-12-08')).toBe('Tomorrow')
    expect(dueLabel('2026-12-14', '2026-12-08')).toBe('Dec 14')
  })

  it('says how long ago something happened', () => {
    const now = new Date(2026, 11, 8, 14, 0)
    expect(relativeTime('2026-12-08T13:58:00', now)).toBe('2 minutes ago')
    expect(relativeTime('2026-12-08T12:00:00', now)).toBe('2 hours ago')
    expect(relativeTime('2026-12-07T09:00:00', now)).toBe('Yesterday')
    expect(relativeTime('2026-12-03T09:00:00', now)).toBe('5 days ago')
    expect(relativeTime('2026-11-01T09:00:00', now)).toBe('Nov 1')
  })
})
