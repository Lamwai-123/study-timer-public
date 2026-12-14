// Real-time catch-up (Option A): after the app is backgrounded or killed, the
// timer stays accurate by replaying wall-clock time instead of silently
// stopping. Covers both the "killed → restored from localStorage" path and the
// "backgrounded → returns to foreground" path for countdown and pomodoro.
import { describe, it, expect, beforeEach } from 'vitest'
import { createStore } from './store.js'
import { _resetForTest, getDay } from './db.js'
import { dateKey } from '../utils/time.js'

const POMODORO = {
  focusSec: 10,
  shortSec: 5,
  longSec: 15,
  cyclesBeforeLong: 2
}

beforeEach(async () => {
  await _resetForTest()
})

describe('real-time catch-up after background / kill', () => {
  it('countdown killed mid-run completes via wall-clock catch-up and records study time', async () => {
    let t = 1_000_000
    const store1 = createStore({ now: () => t })
    await store1.init()
    await store1.updateSettings({ countdownDefaultSec: 10, pomodoro: POMODORO })
    store1.start() // running; runtime persisted to localStorage
    expect(store1.timerState).toBe('running')

    // App killed; 30s of wall-clock passes (duration was only 10s)
    t += 30_000

    // Fresh store = app reopened; restores runtime and catches up
    const store2 = createStore({ now: () => t })
    await store2.init()

    expect(store2.mode).toBe('countdown')
    expect(store2.timerState).toBe('done')
    expect(store2.remaining).toBe(0)
    // The elapsed focus session was preserved into the study record
    const day = await getDay(dateKey())
    expect(day.totalSec).toBeGreaterThanOrEqual(10)
  })

  it('pomodoro killed mid-run replays completed phases and lands on the correct current phase', async () => {
    let t = 2_000_000
    const store1 = createStore({ now: () => t })
    await store1.init()
    await store1.updateSettings({ countdownDefaultSec: 25 * 60, pomodoro: POMODORO })
    store1.setMode('pomodoro')
    store1.start() // focus #1 running; runtime persisted

    // 28s pass: focus1(10) + short1(5) + focus2(10) + longBreak begins (25..40)
    // => currently inside the long break, ~12s remaining.
    t += 28_000

    const store2 = createStore({ now: () => t })
    await store2.init()

    expect(store2.mode).toBe('pomodoro')
    expect(store2.phaseInfo.phase).toBe('long')
    expect(store2.remaining).toBe(12)
    // Both completed focus sessions were recorded (10 + 10)
    const day = await getDay(dateKey())
    expect(day.totalSec).toBeGreaterThanOrEqual(20)
  })

  it('a backgrounded (not killed) countdown self-corrects on the next tick via wall-clock', async () => {
    let t = 5_000_000
    const store = createStore({ now: () => t })
    await store.init()
    await store.updateSettings({ countdownDefaultSec: 60, pomodoro: POMODORO })
    store.start()
    // App backgrounded; 45s pass with NO ticks fired
    t += 45_000
    // Returns to foreground -> visibilitychange triggers store.tick()
    store.tick()
    expect(store.timerState).toBe('running')
    expect(store.remaining).toBe(15) // 60 - 45, not reset to idle
  })

  it('a backgrounded (not killed) pomodoro self-corrects (replays phases) on the next tick', async () => {
    let t = 7_000_000
    const store = createStore({ now: () => t })
    await store.init()
    await store.updateSettings({ countdownDefaultSec: 25 * 60, pomodoro: POMODORO })
    store.setMode('pomodoro')
    store.start()
    // 28s pass in the background with no ticks
    t += 28_000
    store.tick() // foreground tick replays overdue phases via catchUpTo
    expect(store.phaseInfo.phase).toBe('long')
    expect(store.remaining).toBe(12)
    const day = await getDay(dateKey())
    expect(day.totalSec).toBeGreaterThanOrEqual(20)
  })
})
