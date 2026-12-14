// Countdown timer (single run). Pure logic — no DOM, no DB.
// The host app wires onComplete / onTick to UI + study-record persistence.
import { makeElapsed } from './engine.js'

export function createCountdown({
  durationSec,
  now = () => Date.now(),
  onTick,
  onComplete,
  onStateChange,
  initialRemainingSec
}) {
  const clock = makeElapsed()
  let state = 'idle' // idle | running | paused | done

  function remaining() {
    return Math.max(0, durationSec - clock.elapsedSec(now()))
  }
  function emitTick() {
    onTick && onTick(remaining(), durationSec)
  }
  function setState(s) {
    state = s
    onStateChange && onStateChange(s)
  }

  return {
    start(opts = {}) {
      if (state === 'running' || state === 'done') return
      if (typeof initialRemainingSec === 'number' && initialRemainingSec >= 0) {
        const elapsed0 = Math.max(0, durationSec - initialRemainingSec)
        clock.startWithElapsed(elapsed0, now())
      } else {
        clock.start(now())
      }
      if (opts.paused) {
        clock.pause(now())
        setState('paused')
        emitTick()
        return
      }
      setState('running')
      emitTick()
    },
    pause() {
      if (state !== 'running') return
      clock.pause(now())
      setState('paused')
      emitTick()
    },
    resume() {
      // alias of start for paused state
      this.start()
    },
    reset() {
      clock.reset()
      setState('idle')
      emitTick()
    },
    tick() {
      if (state !== 'running') return
      const rem = remaining()
      if (rem <= 0) {
        clock.pause(now())
        setState('done')
        onTick && onTick(0, durationSec)
        onComplete && onComplete()
        return
      }
      emitTick()
    },
    // Real-time catch-up: if the wall clock has advanced past the end while
    // the app was backgrounded/killed, complete the session and fire onComplete
    // (which records study time). No-op otherwise.
    catchUpTo(targetNow) {
      if (state !== 'running') return
      if (Math.floor(clock.elapsedSec(targetNow)) >= durationSec) {
        clock.startWithElapsed(durationSec, targetNow)
        setState('done')
        onTick && onTick(0, durationSec)
        onComplete && onComplete()
      }
    },
    serialize() {
      const c = clock.serialize()
      return {
        kind: 'countdown',
        durationSec,
        baseMs: c.baseMs,
        resumeAt: c.resumeAt,
        running: c.running,
        state
      }
    },
    restore(s) {
      clock.restore(s)
      state = s.state
    },
    remaining,
    elapsedSec() {
      return clock.elapsedSec(now())
    },
    get state() {
      return state
    }
  }
}
