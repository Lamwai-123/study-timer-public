import { presetNames, SOUND_PRESETS } from '../audio/sounds.js'

function presetOptions(selected) {
  return presetNames()
    .map(
      (n) =>
        `<option value="${n}" ${n === selected ? 'selected' : ''}>${SOUND_PRESETS[n].label}</option>`
    )
    .join('')
}

function download(data) {
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'study-timer-backup.json'
  a.click()
  URL.revokeObjectURL(url)
}

export function renderSettingsView(root, store, ctx) {
  const unsub = store.subscribe(() => update())

  function build() {
    const s = store.settings
    root.innerHTML = `
      <div class="settings">
        <h3>時間設定</h3>
        <label>倒數預設（分）<input id="cd" type="number" min="1" value="${s.countdownDefaultSec / 60}" /></label>
        <label>番茄專注（分）<input id="pf" type="number" min="1" value="${s.pomodoro.focusSec / 60}" /></label>
        <label>短休息（分）<input id="ps" type="number" min="1" value="${s.pomodoro.shortSec / 60}" /></label>
        <label>長休息（分）<input id="pl" type="number" min="1" value="${s.pomodoro.longSec / 60}" /></label>
        <label>幾個後長休<input id="pc" type="number" min="1" value="${s.pomodoro.cyclesBeforeLong}" /></label>

        <h3>提示音</h3>
        <label>開始學習<select id="snd-start">${presetOptions(s.sound.startStudy)}</select></label>
        <label>休息結束<select id="snd-break">${presetOptions(s.sound.breakOver)}</select></label>
        <label>音量<input id="vol" type="range" min="0" max="1" step="0.05" value="${s.sound.volume}" /></label>
        <label>震動<select id="vib"><option value="true" ${s.sound.vibrate ? 'selected' : ''}>開</option><option value="false" ${!s.sound.vibrate ? 'selected' : ''}>關</option></select></label>

        <h3>外觀</h3>
        <label>主題<select id="theme"><option value="light" ${s.theme === 'light' ? 'selected' : ''}>淺色</option><option value="dark" ${s.theme === 'dark' ? 'selected' : ''}>深色</option><option value="pixel" ${s.theme === 'pixel' ? 'selected' : ''}>像素二次元</option></select></label>

        <h3>音樂</h3>
        <label>專注自動播 / 休息自動停<select id="link"><option value="true" ${s.musicLink ? 'selected' : ''}>開</option><option value="false" ${!s.musicLink ? 'selected' : ''}>關</option></select></label>

        <h3>備份</h3>
        <button id="export" class="btn">匯出記錄</button>
        <label class="filelabel btn">匯入記錄
          <input id="import" type="file" accept="application/json" hidden />
        </label>
      </div>`

    root.querySelector('#cd').onchange = (e) =>
      store.updateSettings({ countdownDefaultSec: Math.max(1, Math.round(Number(e.target.value) * 60)) })
    root.querySelector('#pf').onchange = (e) =>
      store.updateSettings({ pomodoro: { focusSec: Math.max(1, Math.round(Number(e.target.value) * 60)) } })
    root.querySelector('#ps').onchange = (e) =>
      store.updateSettings({ pomodoro: { shortSec: Math.max(1, Math.round(Number(e.target.value) * 60)) } })
    root.querySelector('#pl').onchange = (e) =>
      store.updateSettings({ pomodoro: { longSec: Math.max(1, Math.round(Number(e.target.value) * 60)) } })
    root.querySelector('#pc').onchange = (e) =>
      store.updateSettings({ pomodoro: { cyclesBeforeLong: Math.max(1, Math.round(Number(e.target.value))) } })
    root.querySelector('#snd-start').onchange = (e) =>
      store.updateSettings({ sound: { startStudy: e.target.value } })
    root.querySelector('#snd-break').onchange = (e) =>
      store.updateSettings({ sound: { breakOver: e.target.value } })
    root.querySelector('#vol').onchange = (e) =>
      store.updateSettings({ sound: { volume: Number(e.target.value) } })
    root.querySelector('#vib').onchange = (e) =>
      store.updateSettings({ sound: { vibrate: e.target.value === 'true' } })
    root.querySelector('#theme').onchange = (e) => {
      store.updateSettings({ theme: e.target.value })
      if (ctx && ctx.applyTheme) ctx.applyTheme(e.target.value)
    }
    root.querySelector('#link').onchange = (e) =>
      store.updateSettings({ musicLink: e.target.value === 'true' })
    root.querySelector('#export').onclick = async () => {
      const data = await store.exportData()
      download(data)
    }
    root.querySelector('#import').onchange = async (e) => {
      if (e.target.files && e.target.files[0]) {
        const txt = await e.target.files[0].text()
        await store.importData(JSON.parse(txt))
        if (ctx && ctx.applyTheme) ctx.applyTheme(store.settings.theme)
      }
    }
    update()
  }

  function update() {
    const s = store.settings
    const set = (sel, v) => {
      const el = root.querySelector(sel)
      if (el && document.activeElement !== el) el.value = v
    }
    set('#cd', s.countdownDefaultSec / 60)
    set('#theme', s.theme)
  }

  build()
  return () => unsub()
}
