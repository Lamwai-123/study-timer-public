// Pure time / date helpers. No DOM, no side effects — easy to unit test.

export function pad2(n) {
  return String(Math.floor(n)).padStart(2, '0')
}

// seconds -> "MM:SS" or "HH:MM:SS"
export function formatTime(totalSec) {
  totalSec = Math.max(0, Math.floor(totalSec))
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  if (h > 0) return `${pad2(h)}:${pad2(m)}:${pad2(s)}`
  return `${pad2(m)}:${pad2(s)}`
}

// seconds -> human label "1 小時 5 分" / "25 分" / "30 秒"
export function formatDuration(totalSec) {
  totalSec = Math.max(0, Math.floor(totalSec))
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  if (h > 0) return `${h} 小時 ${m} 分`
  if (m > 0) return `${m} 分`
  return `${totalSec} 秒`
}

// Date -> 'YYYY-MM-DD' (local time)
export function dateKey(d = new Date()) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

// Parse 'YYYY-MM-DD' -> Date at local midnight
export function parseDateKey(key) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

// All dateKeys in the given month (month is 0-based)
export function monthDays(year, month) {
  const count = new Date(year, month + 1, 0).getDate()
  const out = []
  for (let i = 1; i <= count; i++) {
    out.push(`${year}-${pad2(month + 1)}-${pad2(i)}`)
  }
  return out
}

// The 7 dateKeys of the week (Sun..Sat) containing todayKey
export function weekDays(todayKey = dateKey()) {
  const end = parseDateKey(todayKey)
  const dow = end.getDay()
  const start = new Date(end)
  start.setDate(end.getDate() - dow)
  const out = []
  for (let i = 0; i < 7; i++) {
    out.push(dateKey(start))
    start.setDate(start.getDate() + 1)
  }
  return out
}

// Consecutive study days ending today (or yesterday if today not yet studied).
// dailyMap: { 'YYYY-MM-DD': totalSec }
export function computeStreak(dailyMap, todayKey = dateKey()) {
  let streak = 0
  const cursor = parseDateKey(todayKey)
  // If today has no study yet, allow streak to be counted from yesterday.
  if (!(dailyMap[todayKey] > 0)) {
    cursor.setDate(cursor.getDate() - 1)
  }
  // guard against infinite loop
  for (let guard = 0; guard < 100000; guard++) {
    const k = dateKey(cursor)
    if (dailyMap[k] > 0) {
      streak++
      cursor.setDate(cursor.getDate() - 1)
    } else {
      break
    }
  }
  return streak
}
