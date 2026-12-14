import { formatTime } from '../utils/time.js'

export function renderTimerView(root, store) {
  const unsub = store.subscribe(() => update())

  function build() {
    root.innerHTML = `
      <div class="timer">
        <div class="mode-switch">
          <button class="mode-btn" data-mode="countdown">倒數</button>
          <button class="mode-btn" data-mode="pomodoro">番茄</button>
        </div>
        <div class="clock-wrap">
          <div id="phase-label" class="phase-label"></div>
          <div id="clock" class="clock">25:00</div>
          <div class="progress-track"><div id="progress" class="progress-bar"></div></div>
        </div>
        <div class="quick" id="quick">
          <button data-min="25">25</button>
          <button data-min="45">45</button>
          <button data-min="60">60</button>
        </div>
        <div class="controls">
          <button id="start" class="btn primary">開始</button>
          <button id="reset" class="btn">重置</button>
          <button id="skip" class="btn ghost">跳過</button>
          <button id="finish" class="btn ghost">結束</button>
        </div>
      </div>`

    root.querySelectorAll('.mode-btn').forEach((b) => {
      b.onclick = () => store.setMode(b.dataset.mode)
    })
    root.querySelector('#quick').querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        if (store.timerState !== 'running' && store.timerState !== 'paused') {
          const sec = Number(b.dataset.min) * 60
          if (store.mode === 'pomodoro') {
            // In pomodoro mode the quick presets set the focus duration.
            store.updateSettings({
              pomodoro: { ...store.settings.pomodoro, focusSec: sec }
            })
          } else {
            store.updateSettings({ countdownDefaultSec: sec })
          }
        }
      }
    })
    root.querySelector('#start').onclick = onStart
    root.querySelector('#reset').onclick = () => store.reset()
    root.querySelector('#skip').onclick = () => store.skip()
    root.querySelector('#finish').onclick = () => store.finish()
    update()
  }

  function onStart() {
    if (store.timerState === 'running') store.pause()
    else store.start()
  }

  function update() {
    const s = store
    root
      .querySelectorAll('.mode-btn')
      .forEach((b) => b.classList.toggle('active', b.dataset.mode === s.mode))

    const clock = root.querySelector('#clock')
    if (clock) clock.textContent = formatTime(s.remaining)

    const pl = root.querySelector('#phase-label')
    if (pl) {
      if (s.mode === 'pomodoro' && s.phaseInfo) {
        const info = s.phaseInfo
        if (info.phase === 'focus')
          pl.textContent = `第 ${info.focusInCycle}/${info.cyclesBeforeLong} 個番茄 · 專注中`
        else pl.textContent = info.phase === 'long' ? '長休息' : '短休息'
      } else {
        pl.textContent = ''
      }
    }

    const prog = root.querySelector('#progress')
    if (prog)
      prog.style.width = s.duration
        ? `${100 - (s.remaining / s.duration) * 100}%`
        : '0%'

    const start = root.querySelector('#start')
    if (start)
      start.textContent =
        s.timerState === 'running'
          ? '暫停'
          : s.timerState === 'paused'
            ? '繼續'
            : '開始'

    const skip = root.querySelector('#skip')
    const fin = root.querySelector('#finish')
    if (skip) skip.style.display = s.mode === 'pomodoro' ? '' : 'none'
    if (fin) fin.style.display = s.mode === 'pomodoro' ? '' : 'none'
  }

  build()
  return () => unsub()
}
