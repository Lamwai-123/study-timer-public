// Export / import all local data as a single JSON file (for manual transfer
// between devices, since the two devices never sync automatically).
import {
  getSettings,
  saveSettings,
  putTrack,
  listTracks,
  savePlaylistOrder,
  openDB
} from '../state/db.js'

function bufToB64(buf) {
  const bytes = new Uint8Array(buf)
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}

function b64ToBuf(b64) {
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes.buffer
}

export async function exportAll() {
  const settings = await getSettings()
  const db = await openDB()
  const sessions = await db.getAll('sessions')
  const music = await listTracks()
  const musicData = music.map((t) => ({
    id: t.id,
    name: t.name,
    mime: t.mime,
    data: bufToB64(t.data)
  }))
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    sessions,
    music: musicData,
    playlistOrder: settings.playlistOrder || []
  }
}

export async function importAll(data) {
  if (!data || data.version !== 1) throw new Error('不支援的備份格式')
  await saveSettings(data.settings || {})
  const db = await openDB()
  await db.clear('sessions')
  for (const s of data.sessions || []) {
    await db.put('sessions', s)
  }
  const existing = await db.getAll('music')
  for (const t of existing) {
    await db.delete('music', t.id)
  }
  for (const m of data.music || []) {
    await putTrack({
      id: m.id,
      name: m.name,
      mime: m.mime,
      data: b64ToBuf(m.data)
    })
  }
  await savePlaylistOrder(
    data.playlistOrder || (data.music || []).map((m) => m.id)
  )
  return true
}
