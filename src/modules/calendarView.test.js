import { describe, it, expect, beforeEach } from 'vitest'
import { createStore } from '../state/store.js'
import { renderCalendarView } from './calendarView.js'
import { addSessionEntry, _resetForTest } from '../state/db.js'
import { dateKey } from '../utils/time.js'

beforeEach(async () => {
  await _resetForTest()
})

describe('calendarView', () => {
  it('shows today total + a colored today cell after a session', async () => {
    const store = createStore({ now: () => Date.now() })
    await store.init()
    await addSessionEntry(dateKey(), {
      startTs: 1,
      endTs: 2,
      source: 'countdown',
      sec: 20 * 60
    })
    const root = document.createElement('div')
    document.body.appendChild(root)
    renderCalendarView(root, store)
    await new Promise((r) => setTimeout(r, 30))

    const statsText = root.querySelector('#stats').textContent
    expect(statsText).toContain('20 分')

    const todayCell = root.querySelector('.cal-cell.today')
    expect(todayCell).toBeTruthy()
    expect([...todayCell.classList].some((c) => c.startsWith('lvl'))).toBe(true)

    // clicking the cell opens the detail with the entry
    todayCell.click()
    await new Promise((r) => setTimeout(r, 10))
    const detail = root.querySelector('#detail').textContent
    expect(detail).toContain('倒數')
    expect(detail).toContain('20 分')
  })

  it('renders a 7-column grid with weekday headers', async () => {
    const store = createStore({ now: () => Date.now() })
    await store.init()
    const root = document.createElement('div')
    document.body.appendChild(root)
    renderCalendarView(root, store)
    await new Promise((r) => setTimeout(r, 30))
    expect(root.querySelectorAll('.cal-dow').length).toBe(7)
    const totalCells = root.querySelectorAll('.cal-cell').length
    // at least the days of a month
    expect(totalCells).toBeGreaterThanOrEqual(28)
  })
})
