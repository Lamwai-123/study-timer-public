import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createStore } from './store.js'
import { _resetForTest } from './db.js'

beforeEach(async () => {
  await _resetForTest()
})

describe('music link (Phase E)', () => {
  it('countdown start plays and completion pauses music when linked', async () => {
    let t = 1000
    const store = createStore({ now: () => t })
    await store.init()
    await store.updateSettings({ countdownDefaultSec: 2, musicLink: true })
    const playSpy = vi.spyOn(store.music, 'play')
    const pauseSpy = vi.spyOn(store.music, 'pause')

    store.start()
    expect(playSpy).toHaveBeenCalledTimes(1)

    t += 2000
    store.tick() // completes
    expect(pauseSpy).toHaveBeenCalled()
  })

  it('does not touch music when the link is off', async () => {
    const store = createStore({ now: () => 1000 })
    await store.init()
    await store.updateSettings({ countdownDefaultSec: 2, musicLink: false })
    const playSpy = vi.spyOn(store.music, 'play')
    const pauseSpy = vi.spyOn(store.music, 'pause')

    store.start()
    store.tick()
    expect(playSpy).not.toHaveBeenCalled()
    expect(pauseSpy).not.toHaveBeenCalled()
  })

  it('pomodoro focus plays, break pauses, when linked', async () => {
    let t = 1000
    const store = createStore({ now: () => t })
    await store.init()
    await store.updateSettings({
      musicLink: true,
      pomodoro: { focusSec: 2, shortSec: 1, longSec: 3, cyclesBeforeLong: 2 }
    })
    const playSpy = vi.spyOn(store.music, 'play')
    const pauseSpy = vi.spyOn(store.music, 'pause')

    store.setMode('pomodoro')
    store.start() // focus start -> play
    expect(playSpy).toHaveBeenCalledTimes(1)

    t += 2000
    store.tick() // -> short break -> pause
    expect(pauseSpy).toHaveBeenCalledTimes(1)

    t += 1000
    store.tick() // -> focus #2 -> play again
    expect(playSpy).toHaveBeenCalledTimes(2)
  })
})
