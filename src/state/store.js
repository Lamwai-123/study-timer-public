// Central app store. Owns settings, the active timer, and the music player,
// and wires timer events to: study-record persistence (IndexedDB),
// built-in sound cues, and local notifications.
import { getSettings, saveSettings, addSessionEntry } from './db.js'
import { createCountdown } from '../timer/countdown.js'
import { createPomodoro } from '../timer/pomodoro.js'
import { dateKey } from '../utils/time.js'
import { playPreset } from '../audio/sounds.js'
import { notifyCue, notify } from '../audio/notify.js'
import { createMusicPlayer } from '../audio/musicPlayer.js'
import { exportAll, importAll } from '../utils/backup.js'

export function createStore({ now = () => Date.now() } = {}) {
  let settings = null
  let mode = 'countdown' // 'countdown' | 'pomodoro'
  const music = createMusicPlayer()
  const listeners = new Set()

  // Two fully independent timer modules. Each keeps its OWN timer instance and
  // its OWN state (remaining / duration / timerState / phaseInfo). Switching
  // modes only changes which module is displayed — it never resets, rebuilds,
  // or carries state over from the other module.
  const modules = {
    countdown: { timer: null, timerState: 'idle', remaining: 0, duration: 0, phaseInfo: null },
    pomodoro: { timer: null, timerState: 'idle', remaining: 0, duration: 0, phaseInfo: null }
  }
  const active = () => modules[mode]

  function emit() {
    listeners.forEach((l) => l(api))
  }
  function subscribe(l) {
    listeners.add(l)
    return () => listeners.delete(l)
  }

  function recordSession({ sec, source }) {
    const end = now()
    addSessionEntry(dateKey(), {
      startTs: end - sec * 1000,
      endTs: end,
      sec,
      source
    })
    emit()
  }

  function setModuleIdle(which) {
    const m = modules[which]
    if (which === 'countdown') {
      m.remaining = settings.countdownDefaultSec
      m.duration = settings.countdownDefaultSec
    } else {
      m.remaining = settings.pomodoro.focusSec
      m.duration = settings.pomodoro.focusSec
    }
    m.timerState = 'idle'
    m.phaseInfo = null
  }

  function refreshIdleDurations() {
    setModuleIdle('countdown')
    setModuleIdle('pomodoro')
  }

  // ---- Runtime persistence (survives background-kill / page reload) ----
  // A snapshot of each module's running/paused timer is written to
  // localStorage on every state change. On init() we restore it with
  // wall-clock catch-up so the timer stays accurate even after the phone
  // clears the app from memory.
  let suppressFeedback = false
  const RUNTIME_KEY = 'study-timer-runtime'

  function persistRuntime() {
    try {
      const snap = {
        v: 1,
        mode,
        modules: {
          countdown: modules.countdown.timer
            ? modules.countdown.timer.serialize()
            : null,
          pomodoro: modules.pomodoro.timer
            ? modules.pomodoro.timer.serialize()
            : null
        }
      }
      if (!snap.modules.countdown && !snap.modules.pomodoro) {
        clearRuntime()
      } else {
        localStorage.setItem(RUNTIME_KEY, JSON.stringify(snap))
      }
    } catch (e) {
      /* localStorage may be unavailable; ignore */
    }
  }
  function clearRuntime() {
    try {
      localStorage.removeItem(RUNTIME_KEY)
    } catch (e) {}
  }
  function clearRuntimeModule(which) {
    try {
      const raw = localStorage.getItem(RUNTIME_KEY)
      if (!raw) return
      const snap = JSON.parse(raw)
      if (snap && snap.modules) snap.modules[which] = null
      if (!snap.modules.countdown && !snap.modules.pomodoro) clearRuntime()
      else localStorage.setItem(RUNTIME_KEY, JSON.stringify(snap))
    } catch (e) {}
  }

  function phaseDur(config, phase) {
    if (phase === 'focus') return config.focusSec
    if (phase === 'short') return config.shortSec
    return config.longSec
  }

  function restoreModule(which, s) {
    buildTimer(which, { durationSec: s.durationSec, config: s.config })
    const m = modules[which]
    m.timer.restore(s)
    m.timerState = s.state
    if (s.state === 'running') {
      // Replay wall-clock time that passed while away (completions / phases).
      m.timer.catchUpTo(now())
    }
    m.remaining = m.timer.remaining()
    m.duration = which === 'countdown' ? s.durationSec : phaseDur(s.config, s.phase)
    // Refresh the visible phase info (catch-up may have rotated pomodoro phases).
    m.phaseInfo = typeof m.timer.info === 'function' ? m.timer.info() : null
    emit()
  }

  function restoreRuntime() {
    let snap = null
    try {
      const raw = localStorage.getItem(RUNTIME_KEY)
      snap = raw ? JSON.parse(raw) : null
    } catch (e) {
      snap = null
    }
    if (!snap) return
    if (snap.mode && modules[snap.mode]) mode = snap.mode
    suppressFeedback = true
    if (snap.modules && snap.modules.countdown)
      restoreModule('countdown', snap.modules.countdown)
    if (snap.modules && snap.modules.pomodoro)
      restoreModule('pomodoro', snap.modules.pomodoro)
    suppressFeedback = false
    // If a module finished while the app was away, tell the user once.
    for (const which of ['countdown', 'pomodoro']) {
      const m = modules[which]
      if (m.timerState === 'done') {
        notify(
          '溫習完成',
          which === 'countdown' ? '呢節倒數計時完成啦！' : '番茄鐘完成啦！',
          { vibrate: settings.sound.vibrate }
        )
        clearRuntimeModule(which)
      }
    }
  }

  function buildTimer(which, overrides = {}) {
    const m = modules[which]
    if (which === 'countdown') {
      const durationSec = overrides.durationSec ?? settings.countdownDefaultSec
      m.timer = createCountdown({
        durationSec,
        now,
        onTick: (rem, dur) => {
          m.remaining = rem
          m.duration = dur
          if (which === mode) emit() // only the visible module drives the UI
        },
        onStateChange: (s) => {
          m.timerState = s
          if (settings.musicLink) {
            if (s === 'running') music.play()
            else if (s === 'done') music.pause()
          }
          persistRuntime()
          if (which === mode) emit()
        },
        onComplete: () => {
          recordSession({ sec: durationSec, source: 'countdown' })
          if (!suppressFeedback) {
            playPreset(settings.sound.breakOver, settings.sound.volume)
            notify('溫習完成', '呢節倒數計時完成啦！', {
              vibrate: settings.sound.vibrate
            })
          }
          m.timerState = 'done'
          clearRuntimeModule('countdown')
          if (which === mode && !suppressFeedback) emit()
        }
      })
    } else {
      const config = overrides.config ?? settings.pomodoro
      m.timer = createPomodoro({
        config,
        now,
        handlers: {
          onTick: (rem, dur, info) => {
            m.remaining = rem
            m.duration = dur
            m.phaseInfo = info
            if (which === mode) emit()
          },
          onPhaseChange: (ph, info) => {
            m.phaseInfo = info
            if (settings.musicLink) {
              if (ph === 'focus') music.play()
              else music.pause()
            }
            persistRuntime()
            if (which === mode) emit()
          },
          onCue: (cue) => {
            if (suppressFeedback) return
            playPreset(
              cue === 'startStudy' ? settings.sound.startStudy : settings.sound.breakOver,
              settings.sound.volume
            )
            notifyCue(cue, { vibrate: settings.sound.vibrate })
          },
          onSessionRecord: (e) => recordSession({ ...e, source: 'pomodoro-focus' }),
          onComplete: () => {
            m.timerState = 'done'
            if (settings.musicLink) music.pause()
            clearRuntimeModule('pomodoro')
            if (which === mode && !suppressFeedback) emit()
          }
        }
      })
    }
  }

  function ensureTimer() {
    if (!active().timer) buildTimer(mode)
  }

  const api = {
    get settings() {
      return settings
    },
    get mode() {
      return mode
    },
    get timerState() {
      return active().timerState
    },
    get remaining() {
      return active().remaining
    },
    get duration() {
      return active().duration
    },
    get phaseInfo() {
      return active().phaseInfo
    },
    music,

    subscribe,

    async init() {
      settings = await getSettings()
      refreshIdleDurations()
      restoreRuntime()
      music.volume(settings.sound.volume)
      return api
    },

    // Switching modes is a pure view change. The previous module keeps its
    // entire state untouched; the new module shows whatever it already had
    // (idle default, or a still-running/paused timer from before).
    setMode(m) {
      if (m === mode) return
      mode = m
      emit()
    },

    start() {
      ensureTimer()
      active().timer.start()
      active().timerState = 'running'
      emit()
      // Persist AFTER the timer's state is final — pomodoro's internal
      // onPhaseChange fires before its state flips to 'running', so we must
      // snapshot here to ensure a restore sees the correct running state.
      persistRuntime()
    },
    pause() {
      if (active().timer) active().timer.pause()
      active().timerState = 'paused'
      emit()
      persistRuntime()
    },
    resume() {
      this.start()
    },
    reset() {
      const m = active()
      if (m.timer && (m.timerState === 'running' || m.timerState === 'paused')) {
        const el = typeof m.timer.elapsedSec === 'function' ? m.timer.elapsedSec() : 0
        const isFocus = mode === 'countdown' || (m.phaseInfo && m.phaseInfo.phase === 'focus')
        if (el > 0 && isFocus) {
          recordSession({ sec: el, source: mode === 'countdown' ? 'countdown' : 'pomodoro-focus' })
        }
      }
      m.timer = null
      setModuleIdle(mode)
      clearRuntimeModule(mode)
      emit()
    },
    skip() {
      if (active().timer) active().timer.skip()
      emit()
    },
    finish() {
      if (active().timer) active().timer.finish()
      active().timerState = 'done'
      clearRuntimeModule(mode)
      emit()
    },
    // Tick advances BOTH modules so a running timer keeps counting even while
    // the other module is being viewed — true independence. catchUpTo replays
    // any wall-clock time that elapsed while the app was backgrounded/killed so
    // the current phase / remaining stays accurate (real-time catch-up, Option A).
    tick() {
      for (const which of ['countdown', 'pomodoro']) {
        const m = modules[which]
        if (m.timer && typeof m.timer.catchUpTo === 'function') {
          m.timer.catchUpTo(now())
        }
      }
      for (const which of ['countdown', 'pomodoro']) {
        const m = modules[which]
        if (m.timer) m.timer.tick()
      }
    },

    async updateSettings(patch) {
      settings = await saveSettings(patch)
      // Only refresh the idle modules; a running/paused module keeps its own
      // in-progress state regardless of settings changes.
      for (const which of ['countdown', 'pomodoro']) {
        if (modules[which].timerState === 'idle') setModuleIdle(which)
      }
      music.volume(settings.sound.volume)
      emit()
    },

    async exportData() {
      return exportAll()
    },
    async importData(json) {
      const ok = await importAll(json)
      settings = await getSettings()
      refreshIdleDurations()
      music.volume(settings.sound.volume)
      emit()
      return ok
    }
  }
  return api
}
