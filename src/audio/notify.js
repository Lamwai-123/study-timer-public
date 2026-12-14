// Local notifications + vibration. Both are best-effort: if the browser/OS
// doesn't support them (or permission denied) we simply do nothing.

export function ensurePermission() {
  if (typeof Notification === 'undefined') return Promise.resolve('denied')
  if (Notification.permission === 'granted') return Promise.resolve('granted')
  if (typeof Notification.requestPermission === 'function') {
    return Promise.resolve(Notification.requestPermission())
  }
  return Promise.resolve('denied')
}

export function notify(title, body = '', { vibrate = true } = {}) {
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification(title, { body })
    } catch {
      /* ignore */
    }
  }
  if (
    vibrate &&
    typeof navigator !== 'undefined' &&
    typeof navigator.vibrate === 'function'
  ) {
    try {
      navigator.vibrate(200)
    } catch {
      /* ignore */
    }
  }
}

// Convenience: map a pomodoro cue to a friendly notification.
export function notifyCue(cueName, { vibrate = true } = {}) {
  if (cueName === 'startStudy') {
    notify('開始學習', '專注時間開始，收心溫習啦！', { vibrate })
  } else if (cueName === 'breakOver') {
    notify('休息結束', '休息夠了，回去繼續溫習！', { vibrate })
  }
}
