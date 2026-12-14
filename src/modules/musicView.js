export function renderMusicView(root, store) {
  const music = store.music
  const unsub = music.subscribe(() => update())

  async function build() {
    root.innerHTML = `
      <div class="music">
        <div class="music-now" id="now">未播放</div>
        <div class="music-controls">
          <button id="prev" class="btn ghost">⏮</button>
          <button id="play" class="btn primary">播放</button>
          <button id="next" class="btn ghost">⏭</button>
          <button id="repeat" class="btn ghost">循環</button>
        </div>
        <label class="filelabel btn">＋ 加入音樂
          <input id="file" type="file" accept="audio/*" multiple hidden />
        </label>
        <ul class="tracklist" id="list"></ul>
      </div>`

    root.querySelector('#play').onclick = () => music.toggle()
    root.querySelector('#prev').onclick = () => music.prev()
    root.querySelector('#next').onclick = () => music.next()
    const rep = root.querySelector('#repeat')
    rep.onclick = () => {
      const order = ['loop', 'shuffle', 'one']
      const nx = order[(order.indexOf(music.repeat) + 1) % 3]
      music.setRepeat(nx)
    }
    const file = root.querySelector('#file')
    file.onchange = async () => {
      if (file.files && file.files.length) {
        await music.addFiles(file.files)
        file.value = ''
      }
    }
    await music.load()
    update()
  }

  function update() {
    const cur = music.current()
    const now = root.querySelector('#now')
    if (now)
      now.textContent = cur ? `▶ ${cur.name}` : '未播放'
    const play = root.querySelector('#play')
    if (play)
      play.textContent =
        music.audio && !music.audio.paused ? '暫停' : '播放'
    const rep = root.querySelector('#repeat')
    if (rep)
      rep.textContent =
        music.repeat === 'loop'
          ? '循環'
          : music.repeat === 'shuffle'
            ? '隨機'
            : '單曲'
    const list = root.querySelector('#list')
    if (list) {
      list.innerHTML = ''
      music.tracks.forEach((t, i) => {
        const li = document.createElement('li')
        li.className = 'track' + (i === music.index ? ' active' : '')
        li.innerHTML = `<span class="name">${t.name}</span><button class="del" data-id="${t.id}">✕</button>`
        li.querySelector('.del').onclick = async (e) => {
          e.stopPropagation()
          await music.remove(t.id)
        }
        li.onclick = () => music.select(i)
        list.appendChild(li)
      })
    }
  }

  build()
  return () => unsub()
}
