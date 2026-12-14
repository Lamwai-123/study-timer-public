import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  SOUND_PRESETS,
  presetNames,
  playWithContext,
  playPreset
} from './sounds.js'

describe('sounds', () => {
  it('exposes the preset names the settings allow', () => {
    const names = presetNames()
    expect(names).toContain('chime-up')
    expect(names).toContain('chime-down')
    expect(names.length).toBeGreaterThanOrEqual(3)
  })

  it('playWithContext creates one oscillator per freq and applies volume', () => {
    const ctx = new globalThis.AudioContext()
    const spyGain = vi.spyOn(ctx, 'createGain')
    const spyOsc = vi.spyOn(ctx, 'createOscillator')
    playWithContext(ctx, 'chime-up', 0.4)
    expect(spyOsc).toHaveBeenCalledTimes(SOUND_PRESETS['chime-up'].freqs.length)
    expect(spyGain).toHaveBeenCalledTimes(1)
    const gainNode = spyGain.mock.results[0].value
    expect(gainNode.gain.value).toBe(0.4)
  })

  it('clamps volume into [0,1]', () => {
    const ctx1 = new globalThis.AudioContext()
    const g1 = vi.spyOn(ctx1, 'createGain')
    playWithContext(ctx1, 'chime-up', 5) // over 1
    expect(g1.mock.results[0].value.gain.value).toBe(1)

    const ctx2 = new globalThis.AudioContext()
    const g2 = vi.spyOn(ctx2, 'createGain')
    playWithContext(ctx2, 'chime-up', -2)
    expect(g2.mock.results[0].value.gain.value).toBe(0)
  })

  it('falls back to chime-up for unknown preset names', () => {
    const ctx = new globalThis.AudioContext()
    const spyOsc = vi.spyOn(ctx, 'createOscillator')
    playWithContext(ctx, 'does-not-exist', 0.5)
    expect(spyOsc).toHaveBeenCalled()
  })

  it('playPreset is a safe no-op when WebAudio is unavailable', () => {
    const orig = globalThis.AudioContext
    globalThis.AudioContext = undefined
    globalThis.webkitAudioContext = undefined
    expect(() => playPreset('chime-up', 0.5)).not.toThrow()
    globalThis.AudioContext = orig
  })

  it('playPreset uses the real context without throwing', () => {
    expect(() => playPreset('bell', 0.6)).not.toThrow()
  })
})
