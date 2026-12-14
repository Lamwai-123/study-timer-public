import { describe, it, expect, beforeEach } from 'vitest'
import { createStore } from '../state/store.js'
import { renderMusicView } from './musicView.js'
import { listTracks, _resetForTest } from '../state/db.js'

beforeEach(async () => {
  await _resetForTest()
})

function makeFile(name, text) {
  return new File([text], name, { type: 'audio/mpeg' })
}

describe('musicView', () => {
  it('adds a track via the file input and lists it (persisted)', async () => {
    const store = createStore({ now: () => Date.now() })
    await store.init()
    const root = document.createElement('div')
    document.body.appendChild(root)
    renderMusicView(root, store)
    await new Promise((r) => setTimeout(r, 10))

    const input = root.querySelector('#file')
    Object.defineProperty(input, 'files', {
      value: [makeFile('song1.mp3', 'audio-bytes')],
      configurable: true
    })
    input.dispatchEvent(new Event('change'))
    await new Promise((r) => setTimeout(r, 30))

    const items = root.querySelectorAll('#list .track')
    expect(items.length).toBe(1)
    expect(items[0].textContent).toContain('song1.mp3')

    const tracks = await listTracks()
    expect(tracks.length).toBe(1)
    expect(tracks[0].name).toBe('song1.mp3')
  })

  it('play shows the current track name', async () => {
    const store = createStore({ now: () => Date.now() })
    await store.init()
    const root = document.createElement('div')
    document.body.appendChild(root)
    renderMusicView(root, store)
    await new Promise((r) => setTimeout(r, 10))

    const input = root.querySelector('#file')
    Object.defineProperty(input, 'files', {
      value: [makeFile('song2.mp3', 'x')],
      configurable: true
    })
    input.dispatchEvent(new Event('change'))
    await new Promise((r) => setTimeout(r, 30))

    root.querySelector('#play').click()
    await new Promise((r) => setTimeout(r, 10))
    expect(root.querySelector('#now').textContent).toContain('song2.mp3')
  })

  it('deleting a track removes it from the list', async () => {
    const store = createStore({ now: () => Date.now() })
    await store.init()
    const root = document.createElement('div')
    document.body.appendChild(root)
    renderMusicView(root, store)
    await new Promise((r) => setTimeout(r, 10))

    const input = root.querySelector('#file')
    Object.defineProperty(input, 'files', {
      value: [makeFile('song3.mp3', 'x')],
      configurable: true
    })
    input.dispatchEvent(new Event('change'))
    await new Promise((r) => setTimeout(r, 30))

    root.querySelector('#list .track .del').click()
    await new Promise((r) => setTimeout(r, 30))
    expect(root.querySelectorAll('#list .track').length).toBe(0)
  })
})
