import { describe, it, expect } from 'vitest'
import { DEFAULT_MUSIC, seedDefaultMusic } from './defaultMusic.js'

// ---- helpers to build injected deps ----
function makeDeps(overrides = {}) {
  const stored = {} // meta store
  const tracks = overrides.tracks !== undefined ? overrides.tracks : []
  const calls = { put: [], fetched: [] }
  const fetchBytes = overrides.fetchBytes
    ? overrides.fetchBytes
    : (async (url) => {
        calls.fetched.push(url)
        return new ArrayBuffer(8)
      })
  return {
    calls,
    fetchBytes,
    putTrack: async (t) => {
      calls.put.push(t)
      tracks.push(t)
    },
    listTracks: async () => tracks,
    getMeta: async (k) => (k in stored ? stored[k] : null),
    setMeta: async (k, v) => {
      stored[k] = v
    },
    _stored: stored
  }
}

describe('DEFAULT_MUSIC manifest', () => {
  it('lists the 9 bundled tracks with mp3 urls and sane names', () => {
    expect(DEFAULT_MUSIC).toHaveLength(9)
    const ids = DEFAULT_MUSIC.map((t) => t.id)
    expect(new Set(ids).size).toBe(9) // unique ids
    for (const t of DEFAULT_MUSIC) {
      expect(t.mime).toBe('audio/mpeg')
      expect(t.url.startsWith('music/')).toBe(true)
      expect(t.url.endsWith('.mp3')).toBe(true)
      expect(typeof t.name).toBe('string')
      expect(t.name.length).toBeGreaterThan(0)
    }
  })
})

describe('seedDefaultMusic', () => {
  it('seeds all default tracks when the library is empty and not yet seeded', async () => {
    const d = makeDeps({ tracks: [] })
    const result = await seedDefaultMusic(d)
    expect(result).toBe(true)
    expect(d.calls.put).toHaveLength(9)
    expect(d.calls.fetched).toHaveLength(9)
    // ids/names match the manifest, and tracks are flagged builtin
    d.calls.put.forEach((t, i) => {
      expect(t.id).toBe(DEFAULT_MUSIC[i].id)
      expect(t.name).toBe(DEFAULT_MUSIC[i].name)
      expect(t.builtin).toBe(true)
    })
    // flag set so we don't re-seed
    expect(d._stored.seededDefaultMusic).toBe(true)
  })

  it('does NOT seed again once the seeded flag is set', async () => {
    const d = makeDeps({ tracks: [] })
    d._stored.seededDefaultMusic = true
    const result = await seedDefaultMusic(d)
    expect(result).toBe(false)
    expect(d.calls.put).toHaveLength(0)
    expect(d.calls.fetched).toHaveLength(0)
  })

  it('does NOT seed when the user already has music (just marks done)', async () => {
    const d = makeDeps({
      tracks: [{ id: 't_user1', name: 'mine.mp3', mime: 'audio/mpeg', data: new ArrayBuffer(4) }]
    })
    const result = await seedDefaultMusic(d)
    expect(result).toBe(false)
    expect(d.calls.put).toHaveLength(0)
    expect(d.calls.fetched).toHaveLength(0)
    expect(d._stored.seededDefaultMusic).toBe(true)
  })

  it('fails gracefully (no throw) when fetching a track fails', async () => {
    const d = makeDeps({
      tracks: [],
      fetchBytes: async () => {
        throw new Error('offline')
      }
    })
    const result = await seedDefaultMusic(d)
    expect(result).toBe(false)
    // flag left unset so a later online launch can retry
    expect(d._stored.seededDefaultMusic).toBeUndefined()
  })
})
