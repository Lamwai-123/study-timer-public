import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createStore } from './store.js'
import { _resetForTest } from './db.js'

beforeEach(async () => {
  await _resetForTest()
})

describe('countdown and pomodoro are independent modules', () => {
  it('switching modes shows the other module own state (no carry-over, no reset)', async () => {
    let t = 1000
    const store = createStore({ now: () => t })
    await store.init()
    await store.updateSettings({
      countdownDefaultSec: 600,
      pomodoro: { focusSec: 1500, shortSec: 60, longSec: 300, cyclesBeforeLong: 4 }
    })

    // Countdown idle default
    expect(store.remaining).toBe(600)

    // Start countdown and let it run -> 480 remaining
    store.start()
    t += 120000
    store.tick()
    expect(store.timerState).toBe('running')
    expect(store.remaining).toBe(480)

    // Switch to pomodoro -> shows POMODORO's OWN idle default, untouched by countdown
    store.setMode('pomodoro')
    expect(store.mode).toBe('pomodoro')
    expect(store.timerState).toBe('idle')
    expect(store.remaining).toBe(1500) // pomodoro focus default, NOT 480

    // Switch back -> countdown preserved its running state and remaining
    store.setMode('countdown')
    expect(store.mode).toBe('countdown')
    expect(store.timerState).toBe('running')
    expect(store.remaining).toBe(480)

    // Countdown keeps counting
    t += 60000
    store.tick()
    expect(store.remaining).toBe(420)
  })

  it('a running countdown keeps counting in the background while pomodoro is used independently', async () => {
    let t = 1000
    const store = createStore({ now: () => t })
    await store.init()
    await store.updateSettings({
      countdownDefaultSec: 600,
      pomodoro: { focusSec: 1500, shortSec: 60, longSec: 300, cyclesBeforeLong: 4 }
    })

    store.start() // countdown running
    store.setMode('pomodoro')
    store.start() // pomodoro running independently
    expect(store.mode).toBe('pomodoro')
    expect(store.timerState).toBe('running')

    // Time passes; tick advances BOTH modules independently
    t += 60000
    store.tick()
    expect(store.remaining).toBe(1440) // pomodoro: 1500 - 60

    // Countdown advanced in the background too: 600 - 60 = 540
    store.setMode('countdown')
    expect(store.timerState).toBe('running')
    expect(store.remaining).toBe(540)
  })

  it('resetting one module never touches the other module', async () => {
    let t = 1000
    const store = createStore({ now: () => t })
    await store.init()
    await store.updateSettings({
      countdownDefaultSec: 600,
      pomodoro: { focusSec: 1500, shortSec: 60, longSec: 300, cyclesBeforeLong: 4 }
    })

    store.start() // countdown running (600)
    store.setMode('pomodoro')
    store.start() // pomodoro running (1500)
    t += 30000
    store.tick()
    store.setMode('countdown') // countdown now 570 remaining
    expect(store.remaining).toBe(570)

    store.reset() // reset countdown only
    expect(store.timerState).toBe('idle')
    expect(store.remaining).toBe(600) // back to countdown default

    // Pomodoro is still running with its own remaining
    store.setMode('pomodoro')
    expect(store.timerState).toBe('running')
    expect(store.remaining).toBe(1470) // 1500 - 30
  })

  it('pomodoro keeps its phase when switching away and back', async () => {
    let t = 1000
    const store = createStore({ now: () => t })
    await store.init()
    await store.updateSettings({
      countdownDefaultSec: 600,
      pomodoro: { focusSec: 2, shortSec: 1, longSec: 3, cyclesBeforeLong: 2 }
    })

    store.setMode('pomodoro')
    store.start()
    t += 2000
    store.tick() // focus #1 -> short break (cyclesBeforeLong=2)
    expect(store.phaseInfo.phase).toBe('short')

    store.setMode('countdown')
    expect(store.mode).toBe('countdown')

    // switch back: pomodoro preserved its phase (short break), fully independent
    store.setMode('pomodoro')
    expect(store.phaseInfo.phase).toBe('short')
  })

  it('switching to the same mode is a no-op', async () => {
    const store = createStore({ now: () => 1000 })
    await store.init()
    store.start()
    const before = store.remaining
    store.setMode('countdown')
    expect(store.mode).toBe('countdown')
    expect(store.remaining).toBe(before)
  })
})
