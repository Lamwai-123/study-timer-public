import './styles/main.css'
import { createStore } from './state/store.js'
import { renderTimerView } from './modules/timerView.js'
import { renderCalendarView } from './modules/calendarView.js'
import { renderMusicView } from './modules/musicView.js'
import { renderSettingsView } from './modules/settingsView.js'

const TABS = [
  { key: 'timer', label: '計時', icon: '⏱', render: renderTimerView },
  { key: 'calendar', label: '日曆', icon: '📅', render: renderCalendarView },
  { key: 'music', label: '音樂', icon: '🎵', render: renderMusicView },
  { key: 'settings', label: '設定', icon: '⚙', render: renderSettingsView }
]

function applyTheme(theme) {
  const map = { light: 'light', dark: 'dark', pixel: 'pixel' }
  document.documentElement.dataset.theme = map[theme] || 'light'
}

async function bootstrap() {
  const app = document.getElementById('app')
  const store = createStore()
  await store.init()
  applyTheme(store.settings.theme)

  app.innerHTML = `
    <div class="app-shell">
      <main id="view" class="view"></main>
      <nav class="tabbar" id="tabbar"></nav>
    </div>`

  const viewEl = app.querySelector('#view')
  const tabbar = app.querySelector('#tabbar')
  let destroyCurrent = null

  TABS.forEach((t) => {
    const btn = document.createElement('button')
    btn.className = 'tab'
    btn.dataset.key = t.key
    btn.innerHTML = `<span class="tab-icon">${t.icon}</span><span class="tab-label">${t.label}</span>`
    btn.addEventListener('click', () => navigate(t.key))
    tabbar.appendChild(btn)
  })

  function navigate(key) {
    if (destroyCurrent) destroyCurrent()
    viewEl.innerHTML = ''
    const tab = TABS.find((x) => x.key === key)
    destroyCurrent = tab.render(viewEl, store, {
      applyTheme,
      navigateSettings: () => navigate('settings')
    })
    tabbar
      .querySelectorAll('.tab')
      .forEach((b) => b.classList.toggle('active', b.dataset.key === key))
  }

  // Live ticking for the timer (also keeps background accuracy via Date.now).
  setInterval(() => store.tick(), 250)

  // When the app returns to the foreground after being backgrounded/killed,
  // immediately re-sync the timers from the wall clock so they show the
  // correct remaining time without waiting for the next 250ms tick.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') store.tick()
  })

  navigate('timer')
  window.__store = store
}

// Auto-start only in a real browser page that has the #app mount point.
if (typeof document !== 'undefined' && document.getElementById('app')) {
  bootstrap()
}

export { bootstrap }
