import { describe, it, expect, beforeEach } from 'vitest'
import { createStore } from '../state/store.js'
import { renderTimerView } from './timerView.js'
import { _resetForTest, getDay } from '../state/db.js'
import { dateKey } from '../utils/time.js'

beforeEach(async () => {
  await _resetForTest()
})

function mount(store) {
  const root = document.createElement('div')
  document.body.appendChild(root)
  const destroy = renderTimerView(root, store)
  return { root, destroy }
}

describe('timerView', () => {
  it('renders mode switch, clock and a start button', async () => {
    const store = createStore({ now: () => 1000 })
    await store.init()
    const { root, destroy } = mount(store)
    expect(root.querySelector('.mode-switch')).toBeTruthy()
    expect(root.querySelector('#clock').textContent).toBe('25:00')
    expect(root.querySelector('#start').textContent).toBe('開始')
    expect(root.querySelector('#skip').style.display).toBe('none')
    destroy()
  })

  it('start runs, ticks, and records a countdown session on completion', async () => {
    let t = 1000
    const store = createStore({ now: () => t })
    await store.init()
    await store.updateSettings({ countdownDefaultSec: 120 }) // 2 minutes
    const { root } = mount(store)
    root.querySelector('#start').click()
    expect(store.timerState).toBe('running')
    expect(root.querySelector('#clock').textContent).toBe('02:00')

    t += 120000
    store.tick() // hits zero -> completes
    expect(store.timerState).toBe('done')

    const day = await getDay(dateKey())
    expect(day.totalSec).toBe(120)
  })

  it('switching to pomodoro and starting shows the pomodoro phase label', async () => {
    const store = createStore({ now: () => 1000 })
    await store.init()
    const { root } = mount(store)
    root.querySelector('.mode-btn[data-mode="pomodoro"]').click()
    expect(store.mode).toBe('pomodoro')
    expect(root.querySelector('#skip').style.display).not.toBe('none')
    root.querySelector('#start').click()
    expect(root.querySelector('#phase-label').textContent).toContain('番茄')
  })

  it('pomodoro quick-select buttons set the focus duration (not dead)', async () => {
    const store = createStore({ now: () => 1000 })
    await store.init()
    const { root } = mount(store)
    // switch to pomodoro mode
    root.querySelector('.mode-btn[data-mode="pomodoro"]').click()
    expect(store.mode).toBe('pomodoro')
    // default focus is 25 min
    expect(root.querySelector('#clock').textContent).toBe('25:00')

    // click 45 -> should update focusSec and reflect on the clock
    root.querySelector('#quick button[data-min="45"]').click()
    await new Promise((r) => setTimeout(r, 20))
    expect(store.settings.pomodoro.focusSec).toBe(45 * 60)
    expect(root.querySelector('#clock').textContent).toBe('45:00')

    // click 60 -> updates again (was previously ignored)
    root.querySelector('#quick button[data-min="60"]').click()
    await new Promise((r) => setTimeout(r, 20))
    expect(store.settings.pomodoro.focusSec).toBe(60 * 60)
    // 3600s formats with an hours field: "01:00:00"
    expect(root.querySelector('#clock').textContent).toBe('01:00:00')
  })
})
