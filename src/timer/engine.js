// Accurate elapsed-time model based on Date.now() deltas (not tick counting),
// so it stays correct even if the tab/worker is throttled in the background.
// `running` is paused by accumulating elapsed time into `base`.
export function makeElapsed() {
  let running = false
  let baseMs = 0
  let resumeAt = 0

  return {
    start(now) {
      running = true
      resumeAt = now
    },
    // Start the clock already advanced by `sec` seconds (used when a mode
    // switch must preserve the remaining time of the previous timer).
    startWithElapsed(sec, now) {
      running = true
      baseMs = sec * 1000
      resumeAt = now
    },
    pause(now) {
      if (running) {
        baseMs += now - resumeAt
        running = false
      }
    },
    elapsedMs(now) {
      return running ? baseMs + (now - resumeAt) : baseMs
    },
    elapsedSec(now) {
      return Math.floor(this.elapsedMs(now) / 1000)
    },
    reset() {
      running = false
      baseMs = 0
      resumeAt = 0
    },
    serialize() {
      return { baseMs, resumeAt, running }
    },
    restore(s) {
      baseMs = s.baseMs
      resumeAt = s.resumeAt
      running = s.running
    },
    get isRunning() {
      return running
    }
  }
}
