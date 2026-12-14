import { describe, it, expect, vi } from 'vitest'
import { createCountdown } from './countdown.js'

describe('countdown', () => {
  it('counts down and fires onComplete at zero', () => {
    let t = 1000
    const now = () => t
    const onComplete = vi.fn()
    const cd = createCountdown({ durationSec: 10, now, onComplete })
    expect(cd.state).toBe('idle')
    cd.start()
    expect(cd.state).toBe('running')
    expect(cd.remaining()).toBe(10)
    t += 4000
    cd.tick()
    expect(cd.remaining()).toBe(6)
    t += 6000
    cd.tick()
    expect(cd.state).toBe('done')
    expect(cd.remaining()).toBe(0)
    expect(onComplete).toHaveBeenCalledTimes(1)
  })

  it('pause freezes elapsed, resume continues accurately', () => {
    let t = 1000
    const now = () => t
    const cd = createCountdown({ durationSec: 30, now })
    cd.start()
    t += 10000
    cd.tick()
    expect(cd.remaining()).toBe(20)
    cd.pause()
    expect(cd.state).toBe('paused')
    t += 99999 // time passes while paused
    cd.tick() // no-op while paused
    expect(cd.remaining()).toBe(20)
    cd.resume()
    t += 5000
    cd.tick()
    expect(cd.remaining()).toBe(15)
  })

  it('reset returns to idle with full duration', () => {
    let t = 1000
    const now = () => t
    const cd = createCountdown({ durationSec: 20, now })
    cd.start()
    t += 5000
    cd.tick()
    cd.reset()
    expect(cd.state).toBe('idle')
    expect(cd.remaining()).toBe(20)
  })

  it('does not double-start', () => {
    let t = 1000
    const now = () => t
    const onStateChange = vi.fn()
    const cd = createCountdown({ durationSec: 10, now, onStateChange })
    cd.start()
    cd.start()
    expect(onStateChange).toHaveBeenCalledTimes(1)
  })

  it('reports elapsed seconds for partial recording', () => {
    let t = 1000
    const now = () => t
    const cd = createCountdown({ durationSec: 20, now })
    cd.start()
    t += 6500
    expect(cd.elapsedSec()).toBe(6)
  })
})
