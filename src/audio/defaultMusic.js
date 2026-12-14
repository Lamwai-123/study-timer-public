// Built-in default music shipped with the app.
//
// The AI-generated tracks live in /public/music/*.mp3. On first launch (when the
// user has no music yet) we fetch their bytes and seed them into IndexedDB so the
// music list is never empty. Seeding happens exactly once per device — a meta
// flag (`seededDefaultMusic`) guards it, so deleting the defaults never triggers
// a re-seed.
//
// All I/O is injected so this module is fully unit-testable without a network
// or a real IndexedDB.

export const DEFAULT_MUSIC = [
  { id: 'default_acoustic_guitar', name: '木吉他 Acoustic Guitar', url: 'music/acoustic_guitar.mp3', mime: 'audio/mpeg' },
  { id: 'default_ambient_beats', name: '環境節拍 Ambient Beats', url: 'music/ambient_beats.mp3', mime: 'audio/mpeg' },
  { id: 'default_chill_piano_1', name: '舒緩鋼琴 1 Chill Piano 1', url: 'music/chill_piano_1.mp3', mime: 'audio/mpeg' },
  { id: 'default_chill_piano_2', name: '舒緩鋼琴 2 Chill Piano 2', url: 'music/chill_piano_2.mp3', mime: 'audio/mpeg' },
  { id: 'default_chill_piano_3', name: '舒緩鋼琴 3 Chill Piano 3', url: 'music/chill_piano_3.mp3', mime: 'audio/mpeg' },
  { id: 'default_chill_piano_4', name: '舒緩鋼琴 4 Chill Piano 4', url: 'music/chill_piano_4.mp3', mime: 'audio/mpeg' },
  { id: 'default_chill_piano_5', name: '舒緩鋼琴 5 Chill Piano 5', url: 'music/chill_piano_5.mp3', mime: 'audio/mpeg' },
  { id: 'default_classical_piano', name: '古典鋼琴 Classical Piano', url: 'music/classical_piano.mp3', mime: 'audio/mpeg' },
  { id: 'default_lofi_piano', name: 'Lo-fi 鋼琴 Lo-fi Piano', url: 'music/lofi_piano.mp3', mime: 'audio/mpeg' }
]

const SEED_FLAG = 'seededDefaultMusic'

// seedDefaultMusic ensures the default tracks are present exactly once.
//
// deps:
//   fetchBytes(url) -> Promise<ArrayBuffer>   (browser: (u) => fetch(u).then(r => r.arrayBuffer()))
//   putTrack(track)                            (db.putTrack)
//   listTracks() -> Promise<Array>            (db.listTracks)
//   getMeta(key, fallback)                    (db.getMeta)
//   setMeta(key, value)                       (db.setMeta)
//
// Returns true when it actually seeded, false when skipped (already done or
// already had user music). Any fetch/storage failure is swallowed so a missing
// network (e.g. offline first launch) never crashes the app.
export async function seedDefaultMusic({ fetchBytes, putTrack, listTracks, getMeta, setMeta }) {
  try {
    if (await getMeta(SEED_FLAG)) return false
  } catch (e) {
    // meta unavailable -> proceed cautiously
  }

  let existing = []
  try {
    existing = (await listTracks()) || []
  } catch (e) {
    existing = []
  }
  // User already has music (added before, or a prior seed) -> just mark done.
  if (existing.length > 0) {
    try {
      await setMeta(SEED_FLAG, true)
    } catch (e) {
      /* ignore */
    }
    return false
  }

  try {
    for (const t of DEFAULT_MUSIC) {
      const data = await fetchBytes(t.url)
      await putTrack({
        id: t.id,
        name: t.name,
        mime: t.mime,
        data,
        builtin: true
      })
    }
    await setMeta(SEED_FLAG, true)
    return true
  } catch (e) {
    // Network/file error: leave the flag unset so a later (online) launch can retry.
    return false
  }
}
