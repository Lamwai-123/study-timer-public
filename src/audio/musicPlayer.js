// Local music player. Tracks (audio bytes + mime) live in IndexedDB; we build
// object URLs on the fly for the <audio> element. Supports play/pause,
// next/prev, and loop/shuffle. No network, no streaming.
import { listTracks, putTrack, deleteTrack, getMeta, setMeta } from '../state/db.js'
import { seedDefaultMusic } from './defaultMusic.js'

// Real byte loader for the bundled default tracks (relative to the document so
// it works from a GitHub Pages subpath with base './').
function fetchDefaultBytes(url) {
  return fetch(url).then((r) => {
    if (!r.ok) throw new Error('Failed to fetch ' + url + ': ' + r.status)
    return r.arrayBuffer()
  })
}

export function createMusicPlayer() {
  const audio = typeof Audio !== 'undefined' ? new Audio() : null
  let tracks = []
  let index = -1
  let repeat = 'loop' // 'loop' | 'shuffle' | 'one'
  let _listeners = new Set()

  function emit() {
    _listeners.forEach((l) => l())
  }
  function subscribe(l) {
    _listeners.add(l)
    return () => _listeners.delete(l)
  }

  function objectUrl(track) {
    const blob = new Blob([track.data], { type: track.mime || 'audio/mpeg' })
    return typeof URL !== 'undefined' && URL.createObjectURL
      ? URL.createObjectURL(blob)
      : ''
  }

  async function load() {
    // Seed the bundled default tracks into IndexedDB on first launch (no-op once done).
    try {
      await seedDefaultMusic({
        fetchBytes: fetchDefaultBytes,
        putTrack,
        listTracks,
        getMeta,
        setMeta
      })
    } catch (e) {
      /* ignore seeding errors — user can still add their own music */
    }
    tracks = await listTracks()
    if (index >= tracks.length) index = tracks.length - 1
    emit()
    return tracks
  }

  function current() {
    return index >= 0 && index < tracks.length ? tracks[index] : null
  }

  function play() {
    if (!audio) return
    if (!tracks.length) return
    if (index < 0) index = 0
    const t = tracks[index]
    if (!audio.src || audio.src !== objectUrl(t)) {
      audio.src = objectUrl(t)
    }
    audio.play().catch(() => {})
    emit()
  }
  function pause() {
    if (audio) audio.pause()
    emit()
  }
  function toggle() {
    if (!audio) return
    if (audio.paused) play()
    else pause()
  }

  function _nextIndex() {
    if (tracks.length === 0) return -1
    if (repeat === 'shuffle') return Math.floor(Math.random() * tracks.length)
    if (repeat === 'one') return index
    return (index + 1) % tracks.length
  }
  function next() {
    if (!tracks.length) return
    index = _nextIndex()
    if (audio) {
      audio.src = objectUrl(tracks[index])
      audio.play().catch(() => {})
    }
    emit()
  }
  function prev() {
    if (!tracks.length) return
    index = (index - 1 + tracks.length) % tracks.length
    if (audio) {
      audio.src = objectUrl(tracks[index])
      audio.play().catch(() => {})
    }
    emit()
  }

  function setRepeat(r) {
    repeat = r
    emit()
  }
  function select(i) {
    if (i < 0 || i >= tracks.length) return
    index = i
    play()
  }
  function volume(v) {
    if (audio) audio.volume = Math.max(0, Math.min(1, v))
  }

  async function addFiles(fileList) {
    for (const f of Array.from(fileList)) {
      const data = await f.arrayBuffer()
      const id =
        't_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8)
      await putTrack({
        id,
        name: f.name || '未命名',
        mime: f.type || 'audio/mpeg',
        data
      })
    }
    tracks = await listTracks()
    emit()
    return tracks
  }

  async function remove(id) {
    await deleteTrack(id)
    tracks = await listTracks()
    if (index >= tracks.length) index = tracks.length - 1
    emit()
  }

  if (audio) {
    audio.addEventListener('ended', () => {
      if (tracks.length) next()
    })
  }

  return {
    audio,
    subscribe,
    load,
    current,
    play,
    pause,
    toggle,
    next,
    prev,
    setRepeat,
    select,
    volume,
    addFiles,
    remove,
    get tracks() {
      return tracks
    },
    get index() {
      return index
    },
    get repeat() {
      return repeat
    }
  }
}
