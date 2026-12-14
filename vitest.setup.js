// Test setup: provide browser-like globals that jsdom lacks.
import 'fake-indexeddb/auto'

// ---- WebAudio mock (so sounds.js can run in Node/jsdom) ----
class FakeParam {
  constructor(v = 0) {
    this.value = v
  }
  setValueAtTime() {}
  linearRampToValueAtTime() {}
}
class FakeAudioContext {
  constructor() {
    this.currentTime = 0
    this.destination = {}
    this.state = 'running'
    this._oscCount = 0
    this._gainValue = 1
  }
  createOscillator() {
    this._oscCount++
    return {
      type: 'sine',
      frequency: new FakeParam(440),
      connect() {},
      start() {},
      stop() {}
    }
  }
  createGain() {
    return { gain: new FakeParam(1), connect() {} }
  }
  resume() {
    return Promise.resolve()
  }
}
globalThis.AudioContext = FakeAudioContext
globalThis.webkitAudioContext = FakeAudioContext

// ---- Notification mock ----
class FakeNotification {
  constructor(title, opts) {
    this.title = title
    this.options = opts || {}
    FakeNotification.lastTitle = title
    FakeNotification.lastOptions = this.options
    FakeNotification.instances.push(this)
  }
  static requestPermission() {
    return Promise.resolve('granted')
  }
  static permission = 'granted'
  static instances = []
}
globalThis.Notification = FakeNotification

// ---- navigator.vibrate mock ----
if (typeof globalThis.navigator !== 'undefined') {
  globalThis.navigator.vibrate = () => true
}

// ---- object URLs (jsdom lacks createObjectURL) ----
if (typeof URL !== 'undefined' && !URL.createObjectURL) {
  URL.createObjectURL = () => 'blob:mock'
  URL.revokeObjectURL = () => {}
}

// ---- <audio>/<video> play/pause (jsdom doesn't implement media playback) ----
if (typeof globalThis.HTMLMediaElement !== 'undefined') {
  Object.defineProperty(globalThis.HTMLMediaElement.prototype, 'paused', {
    configurable: true,
    writable: true,
    value: true
  })
  globalThis.HTMLMediaElement.prototype.play = function () {
    this.paused = false
    return Promise.resolve()
  }
  globalThis.HTMLMediaElement.prototype.pause = function () {
    this.paused = true
  }
}

// ---- Blob.arrayBuffer (jsdom lacks it; reconstruct via FileReader) ----
if (typeof Blob !== 'undefined' && !Blob.prototype.arrayBuffer) {
  Blob.prototype.arrayBuffer = function () {
    return new Promise((resolve, reject) => {
      const fr = new FileReader()
      fr.onload = () => resolve(fr.result)
      fr.onerror = () => reject(fr.error)
      fr.readAsArrayBuffer(this)
    })
  }
}
