import { getMonthMap, getDay, getTotalsFor } from '../state/db.js'
import {
  weekDays,
  computeStreak,
  formatDuration,
  dateKey,
  parseDateKey
} from '../utils/time.js'

export function renderCalendarView(root, store) {
  const unsub = store.subscribe(() => {})
  let year = new Date().getFullYear()
  let month = new Date().getMonth()

  async function build() {
    root.innerHTML = `
      <div class="cal">
        <div class="cal-head">
          <button id="prev" class="btn ghost">‹</button>
          <div id="title" class="cal-title"></div>
          <button id="next" class="btn ghost">›</button>
        </div>
        <div class="cal-stats" id="stats"></div>
        <div class="cal-grid" id="grid"></div>
        <div class="cal-detail" id="detail"></div>
      </div>`
    root.querySelector('#prev').onclick = () => {
      month--
      if (month < 0) {
        month = 11
        year--
      }
      render()
    }
    root.querySelector('#next').onclick = () => {
      month++
      if (month > 11) {
        month = 0
        year++
      }
      render()
    }
    await render()
  }

  async function render() {
    const map = await getMonthMap(year, month)
    const todayKey = dateKey()

    root.querySelector('#title').textContent = `${year} 年 ${month + 1} 月`

    // stats window for streak (may cross month boundary)
    const end = parseDateKey(todayKey)
    const windowKeys = []
    for (let i = 0; i < 40; i++) {
      const d = new Date(end)
      d.setDate(end.getDate() - i)
      windowKeys.push(dateKey(d))
    }
    const streakMap = await getTotalsFor(windowKeys)
    const weekTotals = await getTotalsFor(weekDays(todayKey))
    const weekTotal = Object.values(weekTotals).reduce((a, b) => a + b, 0)
    const monthTotal = Object.values(map).reduce((a, b) => a + b, 0)
    const todayTotal = map[todayKey] || 0
    const streak = computeStreak(streakMap, todayKey)

    root.querySelector('#stats').innerHTML = `
      <div><span class="k">今日</span><span class="v">${formatDuration(todayTotal)}</span></div>
      <div><span class="k">本週</span><span class="v">${formatDuration(weekTotal)}</span></div>
      <div><span class="k">本月</span><span class="v">${formatDuration(monthTotal)}</span></div>
      <div><span class="k">連續</span><span class="v">${streak} 天</span></div>`

    const grid = root.querySelector('#grid')
    grid.innerHTML = ''
    const dows = ['日', '一', '二', '三', '四', '五', '六']
    dows.forEach((n) => {
      const c = document.createElement('div')
      c.className = 'cal-dow'
      c.textContent = n
      grid.appendChild(c)
    })
    const keys = Object.keys(map)
    const firstDow = parseDateKey(keys[0]).getDay()
    for (let i = 0; i < firstDow; i++) {
      const e = document.createElement('div')
      e.className = 'cal-cell empty'
      grid.appendChild(e)
    }
    for (const key of keys) {
      const sec = map[key]
      const lvl =
        sec === 0 ? 0 : sec < 15 * 60 ? 1 : sec < 30 * 60 ? 2 : sec < 60 * 60 ? 3 : 4
      const cell = document.createElement('button')
      cell.className = `cal-cell lvl${lvl}`
      const d = parseDateKey(key).getDate()
      cell.innerHTML = `<span class="d">${d}</span><span class="t">${sec ? formatDuration(sec) : ''}</span>`
      if (key === todayKey) cell.classList.add('today')
      cell.onclick = () => showDetail(key)
      grid.appendChild(cell)
    }
  }

  async function showDetail(key) {
    const day = await getDay(key)
    const items = day.entries
      .map(
        (e) =>
          `<li>${e.source === 'countdown' ? '倒數' : '番茄專注'} · ${formatDuration(e.sec)}</li>`
      )
      .join('')
    root.querySelector('#detail').innerHTML = `
      <h4>${key}</h4>
      <p>總時長：${formatDuration(day.totalSec)}</p>
      <ul>${items || '<li>無記錄</li>'}</ul>`
  }

  build()
  return () => unsub()
}
