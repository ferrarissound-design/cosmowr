let ctx,
  master,
  bus,
  noise,
  on = true
const music = new Audio(import.meta.env.BASE_URL + 'score.mp3')
music.loop = true
music.volume = 0.46
function init() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume()
    return
  }
  ctx = new AudioContext()
  master = ctx.createGain()
  bus = ctx.createDynamicsCompressor()
  master.connect(bus).connect(ctx.destination)
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  let a = noise.getChannelData(0)
  for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
}
function tone(f, to, d, v, type = 'sine', delay = 0) {
  let a = ctx.currentTime + delay,
    env = ctx.createGain(),
    osc
  if (type === 'noise') {
    osc = ctx.createBufferSource()
    osc.buffer = noise
    let lp = ctx.createBiquadFilter()
    lp.frequency.setValueAtTime(f, a)
    lp.frequency.exponentialRampToValueAtTime(to, a + d)
    osc.connect(lp).connect(env)
  } else {
    osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(f, a)
    osc.frequency.exponentialRampToValueAtTime(to, a + d)
    osc.connect(env)
  }
  env.connect(master)
  env.gain.setValueAtTime(0.0001, a)
  env.gain.linearRampToValueAtTime(v, a + 0.01)
  env.gain.exponentialRampToValueAtTime(0.0001, a + d)
  osc.start(a)
  osc.stop(a + d)
}
export const audio = {
  volume(v) {
    on = v
    music.muted = !v
    if (master) master.gain.value = v ? 1 : 0
  },
  play() {
    music.play().catch(() => {})
    if (on) init()
  },
  stop() {
    music.pause()
  },
  fx(k) {
    if (!on || !window.AudioContext) return
    init()
    if (k === 'fire') {
      tone(870, 65, 0.21, 0.088, 'triangle')
      tone(5300, 250, 0.18, 0.11, 'noise')
    }
    if (k === 'boom' || k === 'damage') {
      tone(144, 31, 0.86, 0.43)
      tone(3300, 70, 1.45, 0.76, 'noise')
      if (k === 'damage') tone(215, 75, 0.34, 0.12, 'square')
    }
    if (k === 'roll') tone(240, 3600, 0.85, 0.48, 'noise')
    if (k === 'salvo')
      for (let i = 0; i < 5; i++)
        tone(1260, 63, 0.63, 0.14, 'sawtooth', i * 0.068)
    if (k === 'win' || k === 'ping')
      for (let [i, f] of (k === 'win'
        ? [330, 494, 660, 831, 988]
        : [660, 988]
      ).entries())
        tone(f, f, 0.59, 0.12, 'sine', i * 0.12)
  },
}
