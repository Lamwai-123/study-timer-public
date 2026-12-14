import { describe, it, expect, beforeEach } from 'vitest'
import { bootstrap } from './main.js'
import { createStore } from './state/store.js'
import { _resetForTest } from './state/db.js'

beforeEach(async () => {
  await _resetForTest()
  document.body.innerHTML = ''
})

describe('app bootstrap', () => {
  it('builds a 4-tab bar and opens the timer view by default', async () => {
    const app = document.createElement('div')
    app.id = 'app'
    document.body.appendChild(app)

    await bootstrap()

    const tabs = document.querySelectorAll('.tabbar .tab')
    expect(tabs.length).toBe(4)
    expect(document.querySelector('.timer')).toBeTruthy()
    expect(document.querySelector('.tab.active').dataset.key).toBe('timer')
  })

  it('navigates between tabs', async () => {
    const app = document.createElement('div')
    app.id = 'app'
    document.body.appendChild(app)
    await bootstrap()

    const musicTab = [...document.querySelectorAll('.tabbar .tab')].find(
      (t) => t.dataset.key === 'music'
    )
    musicTab.click()
    await new Promise((r) => setTimeout(r, 10))
    expect(document.querySelector('.music')).toBeTruthy()
    expect(document.querySelector('.tab.active').dataset.key).toBe('music')
  })

  it('applies the saved pixel theme on bootstrap', async () => {
    const store = createStore()
    await store.init()
    await store.updateSettings({ theme: 'pixel' })

    const app = document.createElement('div')
    app.id = 'app'
    document.body.appendChild(app)
    await bootstrap()

    expect(document.documentElement.dataset.theme).toBe('pixel')
  })
})
