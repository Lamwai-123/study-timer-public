// Built-in offline notification tones, synthesized with the WebAudio API.
// No audio files needed -> fully offline, tiny footprint.
// Volume is shared with the music player via the stored setting.

export const SOUND_PRESETS = {
  'chime-up': { label: '輕快上行', freqs: [660, 880], type: 'sine', duration: 0.5 },
  'chime-down': { label: '溫和下行', freqs: [880, 660], type: 'sine', duration: 0.5 },
  'bell': { label: '鈴聲', freqs: [784, 1046], type: 'triangle', duration: 0.6 },
  'ding': { label: '單音叮', freqs: [1046], type: 'sine', duration: 0.4 }
}

export function presetNames() {
  return Object.keys(SOUND_PRESETS)
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v))
}

// Synthesize a preset on a given AudioContext. Exported so it can be unit-tested
// with a mock context without touching the real WebAudio singleton.
export function playWithContext(ctx, name, volume = 0.7) {
  if (!ctx) return
  const preset = SOUND_PRESETS[name] || SOUND_PRESETS['chime-up']
  const vol = clamp(volume, 0, 1)
  const t0 = ctx.currentTime
  const gain = ctx.createGain()
  gain.gain.value = vol
  gain.connect(ctx.destination)
  preset.freqs.forEach((f, i) => {
    const start = t0 + i * 0.12
    const osc = ctx.createOscillator()
    osc.type = preset.type
    osc.frequency.setValueAtTime(f, start)
    osc.connect(gain)
    osc.start(start)
    osc.stop(start + preset.duration)
  })
}

let _ctx = null
function getCtx() {
  const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext
  if (!Ctor) return null
  if (!_ctx) {
    try {
      _ctx = new Ctor()
    } catch {
      return null
    }
  }
  // Browsers may suspend the context until a user gesture; resume best-effort.
  if (_ctx.state === 'suspended' && _ctx.resume) _ctx.resume()
  return _ctx
}

// Play a named preset at the given volume. Safe no-op when WebAudio absent.
export function playPreset(name, volume = 0.7) {
  playWithContext(getCtx(), name, volume)
}
