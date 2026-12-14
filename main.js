import { battle } from './battle.js'
import { audio } from './sound.js'
const $ = (id) => document.getElementById(id)
const icons = {
  gear: '<path d="m9 4 1-2h4l1 2 2 1 2-.3 2 3.5-1.3 1.7v4.2L21 16l-2 3.4-2.5-.5-1.8 1L14 22h-4l-1-2-2-1-2 .4L3 16l1.3-2v-4L3 8l2-3.4L7 5Z"/><circle cx="12" cy="12" r="3.4"/>',
  full: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  sound: '<path d="M3 9h4l5-5v16l-5-5H3Zm13-1q3 4 0 8m3-11q6 7 0 14"/>',
  mute: '<path d="M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6"/>',
  next: '<path d="m5 5 7 7-7 7m8-14 7 7-7 7" stroke-width="2.6"/>',
  play: '<path fill="currentColor" d="M6 4v16l13-8Z"/>',
  pad: '<path d="M8 6h8q4 0 5 6l1 5q0 5-6-1H8q-6 6-6 1l1-5q1-6 5-6Zm-2 5h4m-2-2v4m7-1h.2m2-2h.2"/>',
  cup: '<path d="M6 3h12v5q0 6-6 8-6-2-6-8ZM6 5H2q0 6 5 6m11-6h4q0 6-5 6m-5 5v5m-4 0h8"/>',
  close: '<path d="M5 5l14 14M5 19 19 5"/>',
  pause: '<path stroke-width="4" d="M8 5v14M16 5v14"/>',
  burst: '<path d="m12 2 4 10-4-2-4 2Zm-7 9 2 10-5-6m17-4-2 10 5-6m-10-2v8"/>',
  roll: '<path d="M4 11a8 8 0 1 1 2 7M1 7l3 5 5-3m3 0 2 4-4 1Z"/>',
}
const icon = (k) =>
  '<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">' +
  icons[k] +
  '</svg>'
document
  .querySelectorAll('[data-i]')
  .forEach((el) => (el.innerHTML = icon(el.dataset.i)))
const opt = { sound: true, quality: 'auto', fps: false, assist: true, best: 0 }
try {
  Object.assign(opt, JSON.parse(localStorage.cosmowr))
} catch {}
const sound = document.querySelector('.sound')
function save() {
  try {
    localStorage.cosmowr = JSON.stringify(opt)
  } catch {}
  sound.innerHTML = icon(opt.sound ? 'sound' : 'mute')
  sound.setAttribute('aria-pressed', opt.sound)
  $('best').textContent = String(opt.best).padStart(6, 0)
  audio.volume(opt.sound)
}
save()
sound.onclick = () => {
  opt.sound = !opt.sound
  save()
  if (opt.sound) audio.fx('ping')
}
if (!document.fullscreenEnabled) $('full').hidden = true
$('full').onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen()
const panel = $('panel'),
  content = $('contents')
let session
function show(title, body, tag = 'ORBITAL FLEET') {
  content.innerHTML = '<h3>' + tag + '</h3><h2>' + title + '</h2>' + body
  panel.showModal()
}
$('help').onclick = () =>
  show(
    '操作方法',
    `<p>敵編隊を突破し、旗艦のコアを破壊せよ。赤いマーカーが攻撃目標です。</p><p>画面をドラッグして照準を操作。自機が追従し、照準内の敵を自動攻撃します。赤い警告円から離れると被弾を防げます。</p><p>「回避」で一時無敵。「一斉射撃」で複数の敵を同時攻撃。シールドは被弾せずにいると回復します。</p><p>PC はマウス移動で照準、Shift で回避、Space で一斉射撃、Esc で一時停止。</p><button class="wide primary" id="go">出撃する</button>`,
    'FLIGHT MANUAL',
  )
function settings() {
  show(
    '設定',
    `<label>描画品質<select id="quality"><option value="auto">自動調整</option><option value="low">軽量</option><option value="high">高画質</option></select></label>` +
      Object.entries({
        sound: 'サウンド',
        fps: 'FPS 表示',
        assist: '照準アシスト',
      })
        .map(
          ([id, name]) =>
            '<label>' +
            name +
            '<input type="checkbox" id="' +
            id +
            '" ' +
            (opt[id] ? 'checked' : '') +
            '></label>',
        )
        .join('') +
      '<button class="wide primary" id="back">完了</button>',
    'SETTINGS',
  )
  $('quality').value = opt.quality
  content.onchange = (e) => {
    let t = e.target
    opt[t.id] = t.id === 'quality' ? t.value : t.checked
    save()
    session?.resize()
  }
}
$('settings').onclick = settings
const leave = () => {
  session?.stop()
  session = null
  audio.stop()
  panel.close()
  $('home').hidden = false
  $('space').hidden = true
}
function pause() {
  if (!session || panel.open) return
  session.paused = true
  audio.stop()
  show(
    '一時停止',
    '<button class="wide primary" id="back">戦闘再開</button><button class="wide" id="config">設定</button><button class="wide" id="exit">タイトルへ</button>',
    'PAUSED',
  )
}
function finish(win, points, kills) {
  opt.best = Math.max(opt.best, points)
  save()
  audio.stop()
  audio.fx(win ? 'win' : 'boom')
  show(
    win ? '作戦成功' : '機体損失',
    '<p>撃破数　' +
      kills +
      '　 /　 SCORE　' +
      points +
      '</p><button class="wide primary" id="go">再出撃</button><button class="wide" id="exit">タイトルへ</button>',
    win ? 'VICTORY' : 'MISSION FAILED',
  )
}
function start(demo = false) {
  leave()
  $('home').hidden = true
  $('space').hidden = false
  for (let id of ['roll', 'burst', 'pause']) $(id).hidden = demo
  $('skip').hidden = !demo
  audio.play()
  session = battle({ opt, demo, pause, finish, leave })
}
$('launch').onclick = () => start()
$('trailer').onclick = () => start(true)
$('skip').onclick = leave
$('pause').onclick = pause
content.onclick = (e) => {
  switch (e.target.id) {
    case 'go':
      start()
      break
    case 'exit':
      leave()
      break
    case 'back':
      panel.close()
      break
    case 'config':
      settings()
  }
}
panel.onclose = () => {
  if (session?.ended) leave()
  else if (session?.paused) {
    session.paused = false
    audio.play()
  }
}
document.onvisibilitychange = () => {
  if (document.hidden && session) {
    if (session.demo) leave()
    else pause()
  }
}
document.onkeydown = (e) => {
  if (!session || panel.open || e.repeat) return
  if (e.key === 'Escape') {
    session.demo ? leave() : pause()
    e.preventDefault()
  } else if (e.key === 'Shift') session.roll()
  else if (e.code === 'Space') {
    e.preventDefault()
    session.burst()
  }
}
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .register('./sw.js')
    .catch((error) => console.warn('Offline cache unavailable', error))
}
