import { describe, it, expect, beforeEach } from 'vitest'
import { createStore } from '../state/store.js'
import { renderSettingsView } from './settingsView.js'
import { getSettings, _resetForTest } from '../state/db.js'

beforeEach(async () => {
  await _resetForTest()
})

describe('settingsView', () => {
  it('changing focus minutes persists to settings', async () => {
    const store = createStore({ now: () => Date.now() })
    await store.init()
    const root = document.createElement('div')
    document.body.appendChild(root)
    renderSettingsView(root, store, { applyTheme: () => {} })

    const pf = root.querySelector('#pf')
    pf.value = '50'
    pf.dispatchEvent(new Event('change'))
    await new Promise((r) => setTimeout(r, 10))

    const s = await getSettings()
    expect(s.pomodoro.focusSec).toBe(50 * 60)
  })

  it('theme select applies theme to <html> and persists', async () => {
    const store = createStore({ now: () => Date.now() })
    await store.init()
    const root = document.createElement('div')
    document.body.appendChild(root)
    let applied = null
    const themeMap = { light: 'light', dark: 'dark', pixel: 'pixel' }
    renderSettingsView(root, store, {
      applyTheme: (t) => {
        applied = t
        document.documentElement.dataset.theme = themeMap[t] || 'light'
      }
    })

    const theme = root.querySelector('#theme')
    theme.value = 'dark'
    theme.dispatchEvent(new Event('change'))
    await new Promise((r) => setTimeout(r, 10))

    expect(applied).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    const s = await getSettings()
    expect(s.theme).toBe('dark')
  })

  it('pixel theme option is available and applies the pixel dataset', async () => {
    const store = createStore({ now: () => Date.now() })
    await store.init()
    const root = document.createElement('div')
    document.body.appendChild(root)
    let applied = null
    const themeMap = { light: 'light', dark: 'dark', pixel: 'pixel' }
    renderSettingsView(root, store, {
      applyTheme: (t) => {
        applied = t
        document.documentElement.dataset.theme = themeMap[t] || 'light'
      }
    })

    const theme = root.querySelector('#theme')
    expect([...theme.options].some((o) => o.value === 'pixel')).toBe(true)

    theme.value = 'pixel'
    theme.dispatchEvent(new Event('change'))
    await new Promise((r) => setTimeout(r, 10))

    expect(applied).toBe('pixel')
    expect(document.documentElement.dataset.theme).toBe('pixel')
    const s = await getSettings()
    expect(s.theme).toBe('pixel')
  })

  it('music-link toggle persists', async () => {
    const store = createStore({ now: () => Date.now() })
    await store.init()
    const root = document.createElement('div')
    document.body.appendChild(root)
    renderSettingsView(root, store, { applyTheme: () => {} })

    const link = root.querySelector('#link')
    link.value = 'false'
    link.dispatchEvent(new Event('change'))
    await new Promise((r) => setTimeout(r, 10))
    const s = await getSettings()
    expect(s.musicLink).toBe(false)
  })
})
