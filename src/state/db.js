// Local data layer. Everything lives in IndexedDB (== local file on the device).
// Stores: settings, sessions (per day), music (audio Blobs), meta.
import { openDB as idbOpenDB } from 'idb'
import { monthDays } from '../utils/time.js'

const DB_NAME = 'study-timer'
const DB_VERSION = 1

export const DEFAULT_SETTINGS = {
  countdownDefaultSec: 25 * 60,
  pomodoro: {
    focusSec: 25 * 60,
    shortSec: 5 * 60,
    longSec: 15 * 60,
    cyclesBeforeLong: 4
  },
  sound: {
    startStudy: 'chime-up',
    breakOver: 'chime-down',
    volume: 0.7,
    vibrate: true
  },
  theme: 'pixel',
  musicLink: true,
  playlistOrder: []
}

let _dbPromise = null

export function openDB() {
  if (!_dbPromise) {
    _dbPromise = idbOpenDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('settings'))
          db.createObjectStore('settings')
        if (!db.objectStoreNames.contains('sessions'))
          db.createObjectStore('sessions', { keyPath: 'date' })
        if (!db.objectStoreNames.contains('music'))
          db.createObjectStore('music', { keyPath: 'id' })
        if (!db.objectStoreNames.contains('meta'))
          db.createObjectStore('meta')
      }
    })
  }
  return _dbPromise
}

// Test helper: wipe the DB so each test starts clean.
export async function _resetForTest() {
  if (_dbPromise) {
    const db = await _dbPromise
    db.close()
    _dbPromise = null
  }
  try {
    localStorage.clear()
  } catch (e) {
    /* ignore */
  }
  await new Promise((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
    req.onblocked = () => resolve()
  })
}

function mergeDeep(base, patch) {
  const out = Array.isArray(base) ? [...base] : { ...base }
  for (const k in patch) {
    const pv = patch[k]
    if (
      pv &&
      typeof pv === 'object' &&
      !Array.isArray(pv) &&
      base &&
      typeof base[k] === 'object' &&
      !Array.isArray(base[k])
    ) {
      out[k] = mergeDeep(base[k], pv)
    } else {
      out[k] = pv
    }
  }
  return out
}

// ---------- settings ----------
export async function getSettings() {
  const db = await openDB()
  const s = (await db.get('settings', 'main')) || {}
  return {
    ...DEFAULT_SETTINGS,
    ...s,
    pomodoro: { ...DEFAULT_SETTINGS.pomodoro, ...(s.pomodoro || {}) },
    sound: { ...DEFAULT_SETTINGS.sound, ...(s.sound || {}) }
  }
}

export async function saveSettings(patch) {
  const cur = await getSettings()
  const next = mergeDeep(cur, patch)
  const db = await openDB()
  await db.put('settings', next, 'main')
  return next
}

// ---------- sessions (per day study records) ----------
// entry = { startTs, endTs, source: 'countdown' | 'pomodoro-focus', sec }
export async function addSessionEntry(dateKeyStr, entry) {
  const db = await openDB()
  const tx = db.transaction('sessions', 'readwrite')
  const store = tx.objectStore('sessions')
  const rec = (await store.get(dateKeyStr)) || {
    date: dateKeyStr,
    totalSec: 0,
    entries: []
  }
  rec.totalSec += entry.sec
  rec.entries.push(entry)
  await store.put(rec)
  await tx.done
  return rec
}

export async function getDay(dateKeyStr) {
  const db = await openDB()
  return (
    (await db.get('sessions', dateKeyStr)) || {
      date: dateKeyStr,
      totalSec: 0,
      entries: []
    }
  )
}

export async function getTotalsFor(days) {
  const db = await openDB()
  const out = {}
  for (const d of days) {
    const rec = await db.get('sessions', d)
    out[d] = rec ? rec.totalSec : 0
  }
  return out
}

export async function getMonthMap(year, month) {
  const days = monthDays(year, month)
  return getTotalsFor(days)
}

// ---------- music ----------
export async function putTrack(track) {
  const db = await openDB()
  await db.put('music', track)
}

export async function listTracks() {
  const db = await openDB()
  const all = await db.getAll('music')
  const order = (await getSettings()).playlistOrder || []
  const idx = new Map(order.map((id, i) => [id, i]))
  all.sort(
    (a, b) =>
      (idx.has(a.id) ? idx.get(a.id) : 1e9) -
      (idx.has(b.id) ? idx.get(b.id) : 1e9)
  )
  return all
}

export async function deleteTrack(id) {
  const db = await openDB()
  await db.delete('music', id)
  const s = await getSettings()
  s.playlistOrder = (s.playlistOrder || []).filter((x) => x !== id)
  await saveSettings({ playlistOrder: s.playlistOrder })
}

export async function savePlaylistOrder(ids) {
  return saveSettings({ playlistOrder: ids })
}

// ---------- meta ----------
export async function getMeta(key, fallback = null) {
  const db = await openDB()
  const v = await db.get('meta', key)
  return v === undefined ? fallback : v
}

export async function setMeta(key, value) {
  const db = await openDB()
  await db.put('meta', value, key)
  return value
}
