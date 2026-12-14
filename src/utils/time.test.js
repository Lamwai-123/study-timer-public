import { describe, it, expect } from 'vitest'
import {
  formatTime,
  formatDuration,
  dateKey,
  parseDateKey,
  monthDays,
  weekDays,
  computeStreak
} from './time.js'

describe('formatTime', () => {
  it('formats minutes and seconds', () => {
    expect(formatTime(0)).toBe('00:00')
    expect(formatTime(25 * 60)).toBe('25:00')
    expect(formatTime(5 * 60 + 9)).toBe('05:09')
  })
  it('formats hours when >= 3600s', () => {
    expect(formatTime(3600)).toBe('01:00:00')
    expect(formatTime(3661)).toBe('01:01:01')
  })
  it('never goes negative', () => {
    expect(formatTime(-30)).toBe('00:00')
  })
})

describe('formatDuration', () => {
  it('labels hours, minutes, seconds', () => {
    expect(formatDuration(0)).toBe('0 秒')
    expect(formatDuration(45 * 60)).toBe('45 分')
    expect(formatDuration(3600 + 5 * 60)).toBe('1 小時 5 分')
  })
})

describe('dateKey / parseDateKey', () => {
  it('produces local YYYY-MM-DD', () => {
    expect(dateKey(new Date(2026, 7, 28, 23, 59))).toBe('2026-08-28')
  })
  it('round-trips through parseDateKey', () => {
    const d = parseDateKey('2026-08-28')
    expect(d.getFullYear()).toBe(2026)
    expect(d.getMonth()).toBe(7)
    expect(d.getDate()).toBe(28)
  })
})

describe('monthDays', () => {
  it('returns correct count for given month', () => {
    expect(monthDays(2026, 0).length).toBe(31) // Jan
    expect(monthDays(2026, 1).length).toBe(28) // Feb 2026 (non-leap)
    expect(monthDays(2024, 1).length).toBe(29) // Feb 2024 (leap)
    expect(monthDays(2026, 7)[0]).toBe('2026-08-01')
  })
})

describe('weekDays', () => {
  it('returns 7 consecutive days ending on Saturday of that week', () => {
    const wk = weekDays('2026-08-28') // Friday
    expect(wk.length).toBe(7)
    expect(wk[0]).toBe('2026-08-23') // Sunday
    expect(wk[6]).toBe('2026-08-29') // Saturday
  })
})

describe('computeStreak', () => {
  it('counts consecutive days up to today', () => {
    const map = {
      '2026-08-26': 100,
      '2026-08-27': 200,
      '2026-08-28': 50
    }
    expect(computeStreak(map, '2026-08-28')).toBe(3)
  })
  it('counts from yesterday when today not yet studied', () => {
    const map = {
      '2026-08-26': 100,
      '2026-08-27': 200
    }
    expect(computeStreak(map, '2026-08-28')).toBe(2)
  })
  it('is 0 when the run is broken', () => {
    const map = {
      '2026-08-25': 100,
      '2026-08-28': 50
    }
    expect(computeStreak(map, '2026-08-28')).toBe(1)
  })
  it('is 0 with no data', () => {
    expect(computeStreak({}, '2026-08-28')).toBe(0)
  })
})
