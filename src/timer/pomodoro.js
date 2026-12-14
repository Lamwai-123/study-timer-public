// Pomodoro engine: auto-rotates focus <-> (short|long) break.
// Only FOCUS time is reported for study recording.
// `config` = { focusSec, shortSec, longSec, cyclesBeforeLong }
// `handlers`:
//   onTick(remainingSec, totalSec, info)
//   onPhaseChange(phase, info)   phase: 'focus' | 'short' | 'long'
//   onCue(cueName)               cueName: 'startStudy' | 'breakOver'
//   onSessionRecord(entry)       entry: { sec, source:'pomodoro-focus' }  (focus only)
//   onComplete()                 whole session finished (finish() called)
import { makeElapsed } from './engine.js'

function phaseDuration(config, phase) {
  if (phase === 'focus') return config.focusSec
  if (phase === 'short') return config.shortSec
  return config.longSec // 'long'
}

export function createPomodoro({ config, now = () => Date.now(), handlers = {}, initialRemainingSec }) {
  const { onTick, onPhaseChange, onCue, onSessionRecord, onComplete } = handlers
  const clock = makeElapsed()
  let phase = null // 'focus' | 'short' | 'long'
  let state = 'idle' // idle | running | paused | done
  let totalFocus = 0 // completed focus sessions overall
  let focusInCycle = 0 // 1..cyclesBeforeLong, current focus index
  let phaseStartTs = 0 // wall-clock timestamp when the current phase began

  function dur() {
    return phaseDuration(config, phase)
  }
  function remaining() {
    if (state === 'paused') {
      return Math.max(0, dur() - Math.floor(clock.elapsedSec(now())))
    }
    return Math.max(0, dur() - Math.floor((now() - phaseStartTs) / 1000))
  }
  function info() {
    return {
      phase,
      focusInCycle,
      totalFocus,
      cyclesBeforeLong: config.cyclesBeforeLong,
      state
    }
  }
  function emitTick() {
    onTick && onTick(remaining(), dur(), info())
  }
  function recordFocus() {
    const sec = clock.elapsedSec(now())
    if (sec >= 1 && onSessionRecord) {
      onSessionRecord({ sec, source: 'pomodoro-focus' })
    }
  }

  // Enter a focus phase. firstStart => 'startStudy', otherwise => 'breakOver'.
  // atTs lets the catch-up path start a phase at its real wall-clock boundary.
  function beginFocus(isFirstStart, atTs = now()) {
    phase = 'focus'
    focusInCycle = (totalFocus % config.cyclesBeforeLong) + 1
    clock.reset()
    clock.start(atTs)
    phaseStartTs = atTs
    onPhaseChange && onPhaseChange('focus', info())
    onCue && onCue(isFirstStart ? 'startStudy' : 'breakOver')
  }
  function beginBreak(breakPhase, atTs = now()) {
    phase = breakPhase
    clock.reset()
    clock.start(atTs)
    phaseStartTs = atTs
    onPhaseChange && onPhaseChange(breakPhase, info())
    // entering a break plays no cue per PRD (only startStudy / breakOver)
  }

  function advance() {
    if (phase === 'focus') {
      recordFocus()
      totalFocus++
      const next =
        totalFocus % config.cyclesBeforeLong === 0 ? 'long' : 'short'
      beginBreak(next)
    } else {
      // a break finished -> next focus
      beginFocus(false)
    }
    clock.start(now())
    emitTick()
  }

  return {
    start(opts = {}) {
      if (state === 'running' || state === 'done') return
      if (phase === null) {
        beginFocus(true)
        if (
          typeof initialRemainingSec === 'number' &&
          initialRemainingSec >= 0
        ) {
          const elapsed0 = Math.max(
            0,
            config.focusSec - Math.min(initialRemainingSec, config.focusSec)
          )
          clock.startWithElapsed(elapsed0, now())
        }
      }
      if (opts.paused) {
        clock.pause(now())
        state = 'paused'
        emitTick()
        return
      }
      clock.start(now())
      state = 'running'
      emitTick()
    },
    pause() {
      if (state !== 'running') return
      clock.pause(now())
      state = 'paused'
    },
    resume() {
      this.start()
    },
    tick() {
      if (state !== 'running') return
      if (remaining() <= 0) {
        advance()
      } else {
        emitTick()
      }
    },
    // Real-time catch-up: replay wall-clock time that elapsed while the app was
    // backgrounded/killed. Advances through any completed phases using their
    // real boundaries so the current phase keeps its correct remaining time.
    catchUpTo(targetNow) {
      if (state !== 'running') return
      let guard = 0
      while (state === 'running' && guard < 1000) {
        guard++
        const d = phaseDuration(config, phase)
        const elapsed = Math.floor((targetNow - phaseStartTs) / 1000)
        if (elapsed < d) break
        const boundary = phaseStartTs + d * 1000
        if (phase === 'focus') {
          const sec = d
          if (sec >= 1 && onSessionRecord) {
            onSessionRecord({ sec, source: 'pomodoro-focus' })
          }
          totalFocus++
          const next =
            totalFocus % config.cyclesBeforeLong === 0 ? 'long' : 'short'
          beginBreak(next, boundary)
        } else {
          beginFocus(false, boundary)
        }
      }
    },
    skip() {
      if (state !== 'running') return
      if (phase === 'focus') {
        recordFocus()
        totalFocus++
        const next =
          totalFocus % config.cyclesBeforeLong === 0 ? 'long' : 'short'
        beginBreak(next)
      } else {
        beginFocus(false)
      }
      clock.start(now())
      emitTick()
    },
    finish() {
      if (state === 'running' && phase === 'focus') {
        recordFocus()
      }
      state = 'done'
      onComplete && onComplete()
    },
    remaining,
    info,
    serialize() {
      const c = clock.serialize()
      return {
        kind: 'pomodoro',
        config,
        baseMs: c.baseMs,
        resumeAt: c.resumeAt,
        running: c.running,
        state,
        phase,
        totalFocus,
        focusInCycle,
        phaseStartTs
      }
    },
    restore(s) {
      clock.restore(s)
      phase = s.phase
      totalFocus = s.totalFocus
      focusInCycle = s.focusInCycle
      phaseStartTs = s.phaseStartTs
      state = s.state
    },
    get state() {
      return state
    },
    get phase() {
      return phase
    }
  }
}
