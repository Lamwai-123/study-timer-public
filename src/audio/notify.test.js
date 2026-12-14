import { describe, it, expect, beforeEach } from 'vitest'
import { ensurePermission, notify, notifyCue } from './notify.js'

beforeEach(() => {
  // Reset the mock between tests.
  globalThis.Notification.permission = 'granted'
  globalThis.Notification.lastTitle = undefined
  globalThis.Notification.lastOptions = undefined
  globalThis.Notification.instances = []
  let vibrated = false
  Object.defineProperty(globalThis.navigator, 'vibrate', {
    configurable: true,
    value: () => {
      vibrated = true
      return true
    }
  })
  globalThis.__vibrated = () => vibrated
})

describe('notify', () => {
  it('ensurePermission resolves granted when already granted', async () => {
    expect(await ensurePermission()).toBe('granted')
  })

  it('creates a Notification with title/body when granted', () => {
    notify('開始學習', 'hi')
    expect(globalThis.Notification.lastTitle).toBe('開始學習')
    expect(globalThis.Notification.lastOptions.body).toBe('hi')
  })

  it('calls vibrate when enabled and supported', () => {
    notify('休息結束', '', { vibrate: true })
    expect(globalThis.__vibrated()).toBe(true)
  })

  it('does not vibrate when disabled', () => {
    notify('x', '', { vibrate: false })
    expect(globalThis.__vibrated()).toBe(false)
  })

  it('notifyCue maps startStudy / breakOver', () => {
    notifyCue('startStudy')
    expect(globalThis.Notification.lastTitle).toBe('開始學習')
    notifyCue('breakOver')
    expect(globalThis.Notification.lastTitle).toBe('休息結束')
  })

  it('is a safe no-op when Notification is unavailable', () => {
    const orig = globalThis.Notification
    globalThis.Notification = undefined
    expect(() => notify('x')).not.toThrow()
    expect(() => notifyCue('startStudy')).not.toThrow()
    globalThis.Notification = orig
  })
})
