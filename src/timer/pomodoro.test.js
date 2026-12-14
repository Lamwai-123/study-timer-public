import { describe, it, expect } from 'vitest'
import { createPomodoro } from './pomodoro.js'

function makeConfig(over = {}) {
  return { focusSec: 2, shortSec: 1, longSec: 3, cyclesBeforeLong: 2, ...over }
}

function harness(config) {
  let t = 1000
  const events = { phaseChanges: [], cues: [], records: [], ticks: 0, complete: 0 }
  const p = createPomodoro({
    config,
    now: () => t,
    handlers: {
      onTick: () => {
        events.ticks++
      },
      onPhaseChange: (ph, info) =>
        events.phaseChanges.push({
          ph,
          focusInCycle: info.focusInCycle,
          totalFocus: info.totalFocus
        }),
      onCue: (c) => events.cues.push(c),
      onSessionRecord: (e) => events.records.push(e.sec),
      onComplete: () => {
        events.complete++
      }
    }
  })
  return {
    p,
    events,
    set(ms) {
      t = ms
    },
    add(ms) {
      t += ms
      p.tick()
    }
  }
}

describe('pomodoro', () => {
  it('rotates focus -> short -> focus -> long across cycles', () => {
    const { p, events, add } = harness(makeConfig())
    p.start()
    expect(events.phaseChanges[0]).toMatchObject({ ph: 'focus', focusInCycle: 1 })
    expect(events.cues).toEqual(['startStudy'])

    add(2000) // focus #1 done -> short
    expect(p.phase).toBe('short')

    add(1000) // short done -> focus #2, cue breakOver
    expect(p.phase).toBe('focus')
    expect(events.cues).toContain('breakOver')
    expect(events.phaseChanges[2].focusInCycle).toBe(2)

    add(2000) // focus #2 done -> totalFocus=2 %2==0 -> long
    expect(p.phase).toBe('long')

    add(3000) // long done -> focus #3
    expect(p.phase).toBe('focus')
    expect(events.records).toEqual([2, 2]) // only focus recorded, 2s each
  })

  it('only focus time is recorded (breaks are free)', () => {
    const { p, events, add } = harness(makeConfig())
    p.start()
    add(2000) // focus1
    add(1000) // short
    add(2000) // focus2
    add(3000) // long
    expect(events.records).toEqual([2, 2])
    expect(events.records.length).toBe(2)
  })

  it('skip a focus records partial time and moves to break', () => {
    const { p, events, set } = harness(makeConfig())
    p.start()
    set(2000) // 1s into focus
    p.skip()
    expect(p.phase).toBe('short')
    expect(events.records).toEqual([1])
  })

  it('skip a break moves straight to next focus (breakOver cue)', () => {
    const { p, events, add, set } = harness(makeConfig())
    p.start()
    add(2000) // -> short
    set(5000) // time inside short
    p.skip() // -> focus #2
    expect(p.phase).toBe('focus')
    expect(events.cues).toContain('breakOver')
  })

  it('finish records partial focus and ends', () => {
    const { p, events, set } = harness(makeConfig())
    p.start()
    set(2500) // 1.5s into focus
    p.finish()
    expect(p.state).toBe('done')
    expect(events.records).toEqual([1]) // floor(1.5) = 1
    expect(events.complete).toBe(1)
  })

  it('pause/resume keeps focus timing accurate', () => {
    const { p, events, set, add } = harness(makeConfig())
    p.start()
    set(2000) // 1s in
    p.pause()
    set(100000) // long pause
    p.resume()
    add(1000) // +1s -> 2s total -> focus done
    expect(p.phase).toBe('short')
    expect(events.records).toEqual([2])
  })

  it('does not advance when not running', () => {
    const { p, add } = harness(makeConfig())
    // never started
    add(5000)
    expect(p.phase).toBe(null)
    expect(p.state).toBe('idle')
  })
})
