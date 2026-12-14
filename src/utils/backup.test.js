// Phase G: backup export / import round-trip.
import 'fake-indexeddb/auto'
import { exportAll, importAll } from './backup.js'
import {
  openDB,
  addSessionEntry,
  getSettings,
  saveSettings,
  putTrack,
  listTracks,
  _resetForTest
} from '../state/db.js'

function bytesEqual(a, b) {
  const ua = new Uint8Array(a)
  const ub = new Uint8Array(b)
  if (ua.length !== ub.length) return false
  for (let i = 0; i < ua.length; i++) if (ua[i] !== ub[i]) return false
  return true
}

describe('backup', () => {
  beforeEach(async () => {
    await _resetForTest()
  })

  it('export reflects current settings, sessions and music', async () => {
    await saveSettings({ countdownDefaultSec: 1234 })
    const ts = Date.now()
    await addSessionEntry('2026-08-28', {
      startTs: ts,
      endTs: ts + 1000,
      source: 'countdown',
      sec: 1000
    })
    await putTrack({
      id: 't1',
      name: 'song.mp3',
      mime: 'audio/mpeg',
      data: new Uint8Array([9, 8, 7, 6, 5]).buffer
    })

    const out = await exportAll()
    expect(out.version).toBe(1)
    expect(out.settings.countdownDefaultSec).toBe(1234)
    expect(out.sessions.length).toBe(1)
    expect(out.sessions[0].totalSec).toBe(1000)
    expect(out.sessions[0].entries.length).toBe(1)
    expect(out.music.length).toBe(1)
    expect(out.music[0].name).toBe('song.mp3')
    // out.music[0].data is base64 (offline-safe) — decode and compare bytes
    const decoded = new Uint8Array(
      atob(out.music[0].data)
        .split('')
        .map((c) => c.charCodeAt(0))
    )
    expect(bytesEqual(decoded.buffer, new Uint8Array([9, 8, 7, 6, 5]).buffer)).toBe(
      true
    )
  })

  it('import after wipe fully restores data', async () => {
    // seed
    await saveSettings({
      countdownDefaultSec: 99,
      theme: 'dark',
      playlistOrder: ['t1']
    })
    const ts = Date.now()
    await addSessionEntry('2026-08-28', {
      startTs: ts,
      endTs: ts + 2000,
      source: 'pomodoro-focus',
      sec: 2000
    })
    await putTrack({
      id: 't1',
      name: 'a.mp3',
      mime: 'audio/mpeg',
      data: new Uint8Array([1, 2, 3]).buffer
    })
    const exported = await exportAll()

    // wipe everything
    const db = await openDB()
    await db.clear('sessions')
    await db.clear('music')
    await saveSettings({})
    expect((await listTracks()).length).toBe(0)
    expect((await db.getAll('sessions')).length).toBe(0)

    // import
    await importAll(exported)

    const restoredSettings = await getSettings()
    expect(restoredSettings.countdownDefaultSec).toBe(99)
    expect(restoredSettings.theme).toBe('dark')
    expect(restoredSettings.playlistOrder).toEqual(['t1'])

    const sessions = await db.getAll('sessions')
    expect(sessions.length).toBe(1)
    expect(sessions[0].totalSec).toBe(2000)

    const tracks = await listTracks()
    expect(tracks.length).toBe(1)
    expect(tracks[0].name).toBe('a.mp3')
    expect(bytesEqual(tracks[0].data, new Uint8Array([1, 2, 3]).buffer)).toBe(
      true
    )
  })

  it('rejects unsupported backup format', async () => {
    await expect(importAll({ version: 2 })).rejects.toThrow()
    await expect(importAll(null)).rejects.toThrow()
  })
})
