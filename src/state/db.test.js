import { describe, it, expect, beforeEach } from 'vitest'
import {
  _resetForTest,
  getSettings,
  saveSettings,
  DEFAULT_SETTINGS,
  addSessionEntry,
  getDay,
  getMonthMap,
  getTotalsFor,
  putTrack,
  listTracks,
  deleteTrack,
  savePlaylistOrder,
  openDB
} from './db.js'

beforeEach(async () => {
  await _resetForTest()
})

describe('settings', () => {
  it('returns defaults when empty', async () => {
    const s = await getSettings()
    expect(s.countdownDefaultSec).toBe(DEFAULT_SETTINGS.countdownDefaultSec)
    expect(s.pomodoro.focusSec).toBe(25 * 60)
    expect(s.sound.volume).toBe(0.7)
  })

  it('deep-merges nested patches and persists', async () => {
    await saveSettings({
      pomodoro: { focusSec: 50 * 60 },
      sound: { volume: 0.3 }
    })
    const s = await getSettings()
    expect(s.pomodoro.focusSec).toBe(50 * 60)
    expect(s.pomodoro.shortSec).toBe(5 * 60) // untouched nested value kept
    expect(s.sound.volume).toBe(0.3)
    expect(s.theme).toBe('pixel') // untouched top-level kept
  })

  it('survives reopen (persistence)', async () => {
    await saveSettings({ theme: 'dark', countdownDefaultSec: 45 * 60 })
    const db = await openDB()
    const raw = await db.get('settings', 'main')
    expect(raw.theme).toBe('dark')
    expect(raw.countdownDefaultSec).toBe(45 * 60)
  })
})

describe('sessions', () => {
  it('accumulates totalSec across entries for a day', async () => {
    await addSessionEntry('2026-08-28', {
      startTs: 1,
      endTs: 2,
      source: 'countdown',
      sec: 600
    })
    await addSessionEntry('2026-08-28', {
      startTs: 3,
      endTs: 4,
      source: 'pomodoro-focus',
      sec: 300
    })
    const day = await getDay('2026-08-28')
    expect(day.totalSec).toBe(900)
    expect(day.entries.length).toBe(2)
  })

  it('returns zero record for an empty day', async () => {
    const day = await getDay('2026-08-01')
    expect(day.totalSec).toBe(0)
    expect(day.entries).toEqual([])
  })

  it('getMonthMap maps every day of the month', async () => {
    await addSessionEntry('2026-08-28', {
      startTs: 1,
      endTs: 2,
      source: 'countdown',
      sec: 100
    })
    const map = await getMonthMap(2026, 7) // August (0-based)
    expect(map['2026-08-28']).toBe(100)
    expect(map['2026-08-01']).toBe(0)
    expect(Object.keys(map).length).toBe(31)
  })

  it('getTotalsFor returns per-day totals', async () => {
    await addSessionEntry('2026-08-28', {
      startTs: 1,
      endTs: 2,
      source: 'countdown',
      sec: 100
    })
    const totals = await getTotalsFor(['2026-08-27', '2026-08-28'])
    expect(totals['2026-08-28']).toBe(100)
    expect(totals['2026-08-27']).toBe(0)
  })
})

describe('music', () => {
  // Tracks store raw audio bytes as ArrayBuffer (survives IndexedDB structured
  // clone in every environment); the UI reconstructs a Blob for <audio>.
  const track = (id, text) => ({
    id,
    name: id + '.mp3',
    mime: 'audio/mpeg',
    data: new TextEncoder().encode(text).buffer
  })

  it('stores and lists tracks honoring playlist order', async () => {
    await putTrack(track('a', 'x'))
    await putTrack(track('b', 'y'))
    await putTrack(track('c', 'z'))
    await savePlaylistOrder(['c', 'a', 'b'])
    const list = await listTracks()
    expect(list.map((t) => t.id)).toEqual(['c', 'a', 'b'])
  })

  it('deletes a track and removes it from playlist order', async () => {
    await putTrack(track('a', 'x'))
    await putTrack(track('b', 'y'))
    await savePlaylistOrder(['a', 'b'])
    await deleteTrack('a')
    const list = await listTracks()
    expect(list.map((t) => t.id)).toEqual(['b'])
    const s = await getSettings()
    expect(s.playlistOrder).toEqual(['b'])
  })

  it('persists audio bytes across reopen', async () => {
    await putTrack(track('a', 'hello'))
    const list = await listTracks()
    const text = new TextDecoder().decode(list[0].data)
    expect(text).toBe('hello')
  })
})
