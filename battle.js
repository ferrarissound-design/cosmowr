import * as T from 'three'
import { hull, armour } from './fleet.js'
import { audio } from './sound.js'
const $ = (id) => document.getElementById(id)
const clamp = (n, l = 0, h = 1) => Math.max(l, Math.min(h, n))
const { sin, cos, PI, hypot } = Math
const ice = '#59eaff',
  hot = '#ff4d31'
let renderer
export function battle({ opt, demo, finish, leave }) {
  const canvas = $('hud'),
    g = canvas.getContext('2d'),
    sky = $('sky')
  const state = { demo, paused: false, ended: false, resize, stop, roll, burst }
  renderer ??= new T.WebGLRenderer({
    canvas: $('game'),
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(58, 1, 0.2, 1800)
  const sun = new T.DirectionalLight(0xffead2, 4.12)
  sun.position.set(6, 9, -6)
  const rim = new T.DirectionalLight(0x75baff, 2.2)
  rim.position.set(-7, 1, 3)
  scene.add(sun, rim, new T.HemisphereLight(0xdaeaff, 0x606e9c, 1.82))
  scene.fog = new T.FogExp2(0x263659, 0.0015)
  const mat = new T.MeshStandardMaterial({
    map: armour(),
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.62,
    metalness: 0.18,
    flatShading: true,
  })
  const farMaterial = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  })
  const fleet = {}
  for (let [type, count] of Object.entries({
    hero: 1,
    distantAlly: 26,
    distantEnemy: 26,
    distantCarrier: 6,
    enemy: 45,
    ally: 28,
    carrier: 6,
    boss: 1,
  })) {
    const mesh = new T.InstancedMesh(
      hull(type),
      type.startsWith('distant') ? farMaterial : mat,
      count,
    )
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    fleet[type] = mesh
    scene.add(mesh)
  }
  const dummy = new T.Object3D()
  let w, h, m, aspect, tan, ratio, quality
  function resize() {
    w = innerWidth
    h = innerHeight
    m = Math.min(w, h)
    aspect = w / h
    cam.aspect = aspect
    tan = Math.tan((cam.fov * PI) / 360)
    cam.updateProjectionMatrix()
    quality = opt.quality
    ratio =
      quality === 'low'
        ? 0.78
        : quality === 'high'
          ? Math.min(devicePixelRatio, 2)
          : Math.min(devicePixelRatio, 1.45, Math.sqrt(1800000 / w / h))
    renderSize()
    let d = Math.min(1.6, devicePixelRatio)
    canvas.width = w * d
    canvas.height = h * d
    g.setTransform(d, 0, 0, d, 0, 0)
  }
  function renderSize() {
    renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false)
  }
  resize()
  window.addEventListener('resize', resize)
  function ship(type, x, y, z, size, rx, ry, rz) {
    let batch = fleet[type]
    dummy.position.set(
      (2 * x - 1) * z * tan * aspect,
      (1 - 2 * y) * z * tan,
      -z,
    )
    dummy.rotation.set(rx, ry, rz, 'YXZ')
    dummy.scale.setScalar(size)
    dummy.updateMatrix()
    batch.setMatrixAt(batch.count++, dummy.matrix)
  }
  let seed = 1307
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const enemies = [],
    shots = [],
    effects = [],
    beams = []
  const swarm = Array.from({ length: 52 }, (_, i) => ({
    sign: i % 2 ? 1 : -1,
    u: rnd(),
    v: rnd(),
    speed: 0.036 + rnd() * 0.097,
    z: 85 + rnd() * 340,
  }))
  const dust = Array.from({ length: 110 }, () => [rnd() * PI * 2, rnd(), rnd()])
  let time = 0,
    stage = 0,
    remaining = 0,
    points = 0,
    kills = 0,
    combo = 0,
    lastKill = -10,
    next = 0
  let x = 0.5,
    y = 0.43,
    px = 0.5,
    py = 0.7,
    bank = 0,
    health = 100,
    shield = 60,
    hurt = -10,
    fire = 0,
    dodge = -10,
    salvo = -10
  let last = performance.now(),
    fps = 60,
    frames = 0,
    sample = last,
    raf,
    prev = 0,
    finalAt = 0,
    win = false
  let pointer = null,
    lx,
    ly
  const dist = (u, v, a, b) => hypot((a - u) * w, (b - v) * h) / m
  function input(e) {
    if (demo || state.paused) return
    if (e.type === 'pointerdown') {
      pointer = e.pointerId
      canvas.setPointerCapture(pointer)
      lx = e.clientX
      ly = e.clientY
    }
    if (e.pointerType === 'mouse') {
      x = e.clientX / w
      y = e.clientY / h
    } else if (pointer === e.pointerId) {
      x += ((e.clientX - lx) * 1.55) / w
      y += ((e.clientY - ly) * 1.55) / h
      lx = e.clientX
      ly = e.clientY
    }
    x = clamp(x, 0.04, 0.96)
    y = clamp(y, 0.1, 0.83)
  }
  canvas.onpointerdown = canvas.onpointermove = input
  canvas.onlostpointercapture = () => (pointer = null)
  function roll() {
    if (time - dodge < 3 || state.paused || finalAt) return
    dodge = time
    audio.fx('roll')
  }
  function burst() {
    if (time - salvo < 7 || state.paused || finalAt || !enemies.length) return
    salvo = time
    audio.fx('salvo')
    for (let e of [...enemies].slice(0, 8)) {
      beams.push({
        x: px,
        y: py,
        u: e.x,
        v: e.y,
        life: 0.45,
        max: 0.45,
        color: '#ffbb58',
      })
      hit(e, e.boss ? 22 : 5)
    }
  }
  $('roll').onclick = roll
  $('burst').onclick = burst
  function stop() {
    cancelAnimationFrame(raf)
    window.removeEventListener('resize', resize)
    canvas.onpointerdown =
      canvas.onpointermove =
      canvas.onlostpointercapture =
        null
    $('roll').onclick = $('burst').onclick = null
    for (let mesh of Object.values(fleet)) {
      mesh.geometry.dispose()
      mesh.dispose()
    }
    mat.map.dispose()
    mat.dispose()
    farMaterial.dispose()
  }
  function spawn(i, boss = false) {
    let phase = rnd() * 6.28
    enemies.push({
      x: 0.5,
      y: 0.32,
      hp: boss ? 110 : stage === 1 ? 4 : 6,
      phase,
      i,
      boss,
      born: time,
      z: 250,
      sx: 0.14 + (i % 5) * 0.18,
      sy: 0.21 + (Math.floor(i / 5) % 3) * 0.15,
      attack: time + 1.6 + rnd() * 5,
    })
  }
  function wave() {
    stage++
    next = 0
    prev = time
    remaining = [0, 12, 18, 1][stage]
    if (stage === 3) spawn(0, true)
    else for (let i = 0; i < Math.min(10, remaining); i++) spawn(i)
    audio.fx('ping')
  }
  function explode(a, b, s) {
    effects.push({ a, b, s, age: 0, angle: rnd() * 6.28 })
  }
  function hit(e, power) {
    if (e.boss && demo && time < 19.7) e.hp = Math.max(2, e.hp)
    e.hp -= power
    e.flash = 0.08
    if (e.hp > 0) return
    enemies.splice(enemies.indexOf(e), 1)
    remaining--
    kills++
    combo = time - lastKill < 2.6 ? Math.min(8, combo + 1) : 1
    lastKill = time
    points += e.boss ? 10000 : 250 * combo
    explode(e.x, e.y, e.boss ? 2.6 : 1)
    audio.fx('boom')
    if (remaining > enemies.length) spawn(e.i)
    if (!remaining) {
      shots.length = 0
      if (stage === 3) {
        finalAt = time
        win = true
      } else {
        next = time + 1.6
        shield = 60
        health = Math.min(100, health + 15)
      }
    }
  }
  function attack(e, offset = 0) {
    shots.push({
      a: e.x,
      b: e.y,
      u: px + (offset * m) / w,
      v: py,
      age: 0,
      life: e.boss ? 1.18 : 1.55,
    })
  }
  function update(dt) {
    time += dt
    if (!stage || (next && time >= next)) wave()
    if (demo && time > 13 && stage !== 3) {
      enemies.length = shots.length = 0
      stage = 2
      wave()
    }
    if (demo && time > 19.7 && enemies.length) hit(enemies[0], 200)
    if (finalAt) {
      if (win && time - finalAt < 1.45 && rnd() < dt * 16)
        explode(0.5 + (rnd() - 0.5) * 0.4, 0.32 + rnd() * 0.16, 0.5 + rnd())
      if (!demo && time - finalAt > 1.9) {
        state.ended = true
        finish(win, points, kills)
      }
    }
    if (demo && enemies.length) {
      let e = enemies[0]
      x += (e.x - x) * Math.min(dt * 6, 1)
      y += (e.y - y) * Math.min(dt * 6, 1)
      if (time > 5 && time < 6) roll()
      if (time > 9 && time < 10) burst()
    }
    let dx = clamp(0.5 + (x - 0.5) * 0.84, 0.13, 0.87) - px
    bank += (clamp(dx * 7, -0.92, 0.92) - bank) * Math.min(1, dt * 7)
    px += dx * Math.min(1, dt * 4.7)
    py += (0.48 + y * 0.44 - py) * Math.min(1, dt * 5)
    let target,
      nearest = opt.assist ? 0.147 : 0.054
    for (let e of enemies) {
      let a = time - e.born,
        p = e.phase + a * 0.87
      e.flash = Math.max(0, (e.flash || 0) - dt)
      if (e.boss) {
        e.x = 0.5 + 0.23 * sin(a * 0.65)
        e.y = 0.335 + 0.086 * sin(a * 1.27)
        e.z = 125 + 180 * Math.exp(-a * 1.5)
      } else {
        e.x = clamp(e.sx + 0.118 * sin(p) + 0.055 * sin(p * 2.3), 0.075, 0.925)
        e.y = clamp(
          e.sy + 0.102 * cos(p * 1.43) + 0.045 * sin(p * 2),
          0.14,
          0.61,
        )
        e.z = 72 + 38 * sin(p * 0.85) + 160 * Math.exp(-a * 1.6)
      }
      let d = dist(x, y, e.x, e.y)
      if (d < nearest || (e.boss && d < 0.115)) {
        nearest = d
        target = e
      }
      if (!finalAt && time > e.attack) {
        attack(e)
        if (e.boss) {
          attack(e, 0.16)
          attack(e, -0.16)
        }
        e.attack = time + (e.boss ? 1.04 : 4 + rnd() * 4)
      }
    }
    if (!finalAt && target && time >= fire) {
      fire = time + 0.087
      for (let s of [-1, 1])
        beams.push({
          x: px + (s * 0.071 * m) / w,
          y: py,
          u: target.x,
          v: target.y,
          life: 0.12,
          max: 0.12,
          color: ice,
        })
      audio.fx('fire')
      hit(target, 1)
    }
    for (let i = shots.length - 1; i >= 0; i--) {
      let q = shots[i]
      q.age += dt
      if (q.age < q.life) continue
      shots.splice(i, 1)
      if (
        dist(q.u, q.v, px, py) < 0.112 &&
        time - dodge > 0.85 &&
        time - hurt > 0.32 &&
        !demo
      ) {
        hurt = time
        shield -= stage === 1 ? 16 : 22
        if (shield < 0) {
          health = Math.max(0, health + shield)
          shield = 0
        }
        audio.fx('damage')
        if (!health) {
          finalAt = time
          explode(px, py, 2)
          shots.length = 0
          break
        }
      }
    }
    if (time - hurt > 3.6) shield = Math.min(60, shield + dt * 10)
    if (rnd() < dt * 2.4)
      explode(rnd(), 0.15 + rnd() * 0.49, 0.17 + rnd() * 0.32)
    for (let i = effects.length - 1; i >= 0; i--)
      if ((effects[i].age += dt) > 1.25) effects.splice(i, 1)
    for (let i = beams.length - 1; i >= 0; i--)
      if ((beams[i].life -= dt) < 0) beams.splice(i, 1)
    return target
  }
  const soot = document.createElement('canvas')
  soot.width = soot.height = 128
  const smoke = soot.getContext('2d')
  for (let i = 0; i < 480; i++) {
    let u = 64 + sin(i * 4) * i * 0.1,
      v = 64 + cos(i * 7) * i * 0.1
    smoke.fillStyle = i % 3 ? '#25202951' : '#86534248'
    smoke.beginPath()
    smoke.arc(u, v, 5 + 6 * (1 + cos(i * 13)), 0, PI * 2)
    smoke.fill()
  }
  const glowMaps = {}
  function glow(x, y, r, color, squash = 1) {
    let map = glowMaps[color]
    if (!map) {
      map = glowMaps[color] = document.createElement('canvas')
      map.width = map.height = 128
      let ctx = map.getContext('2d'),
        grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
      for (let [p, c] of [
        [0, '#ffffff'],
        [0.08, '#fff5de'],
        [0.19, color],
        [0.38, color + '7c'],
        [1, color + '00'],
      ])
        grad.addColorStop(p, c)
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, 128, 128)
    }
    g.drawImage(map, x - r, y - r * squash, r * 2, r * 2 * squash)
  }
  function line(x, y, u, v, color, n = 1) {
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(u, v)
    g.lineWidth = n
    g.strokeStyle = color
    g.stroke()
  }
  function ring(x, y, r, color, n = 1) {
    g.strokeStyle = color
    g.lineWidth = n
    g.beginPath()
    g.arc(x, y, r, 0, PI * 2)
    g.stroke()
  }
  function bolt(x, y, u, v, c, k = 1) {
    line(x, y, u, v, c + '34', 8 * k)
    line(x, y, u, v, c, 3 * k)
    line(x, y, u, v, '#ffffff', k)
  }
  function text(
    str,
    x,
    y,
    size,
    color = 'white',
    align = 'center',
    font = 'Rajdhani',
  ) {
    g.font = '700 ' + size + 'px ' + font + ', sans-serif'
    g.fillStyle = color
    g.textAlign = align
    g.shadowColor = '#000'
    g.shadowBlur = 5
    g.fillText(str, x, y)
    g.shadowBlur = 0
  }
  function draw(target) {
    g.clearRect(0, 0, w, h)
    for (let mesh of Object.values(fleet)) mesh.count = 0
    let t = time,
      ox = (0.5 - px) * 0.1,
      oy = (0.68 - py) * 0.16
    let shake = clamp(1 - (time - hurt) * 3) * 0.012
    sky.style.transform =
      'translate(' +
      ox * 85 +
      '%,' +
      oy * 100 +
      '%) rotate(' +
      bank * 2 +
      'deg)'
    cam.position.x = shake * sin(t * 110)
    cam.position.y = shake * cos(t * 123)
    let factor = m / h
    let cinematic = demo
      ? 1 +
        1.85 * Math.exp(-t * 0.81) +
        0.72 * Math.exp(-Math.pow((t - 7) * 1.6, 2))
      : 1
    const low = quality === 'low' || (quality === 'auto' && fps < 50)
    let heroScale = 0.515 * factor * cinematic
    for (let i = 0; i < 6; i++) {
      let side = i % 2 ? 1 : -1,
        j = Math.floor(i / 2)
      ship(
        low || (quality !== 'high' && j > 0) ? 'distantCarrier' : 'carrier',
        0.5 + side * (0.43 - j * 0.103) + ox + 0.055 * sin(t * 0.09 + j),
        0.24 + 0.13 * j + oy + 0.09 * side,
        250 + j * 85,
        (j ? 3 : 7) * factor,
        -0.16,
        side * (1.12 + 0.2 * j),
        side * 0.18,
      )
    }
    for (let a of swarm) {
      let u = (a.u + t * a.speed) % 1,
        v = 0.12 + a.v * 0.49 + 0.12 * sin(t * 0.61 + a.u * 62) + oy
      let sx = a.sign > 0 ? u : 1 - u
      ship(
        low || (quality !== 'high' && a.z > 185)
          ? a.sign > 0
            ? 'distantAlly'
            : 'distantEnemy'
          : a.sign > 0
            ? 'ally'
            : 'enemy',
        sx,
        v,
        a.z,
        1.66 * factor,
        -0.15,
        -a.sign * 1.27,
        sin(a.u + t),
      )
    }
    for (let e of enemies) {
      let a = t - e.born
      if (e.boss)
        ship(
          'boss',
          e.x,
          e.y,
          e.z,
          10.4 * factor,
          -0.075,
          Math.PI + 0.56 * cos(a * 0.76),
          0.11 * sin(a),
        )
      else
        ship(
          'enemy',
          e.x,
          e.y,
          e.z,
          1.61 * factor,
          0.2,
          PI + 0.52 * cos(e.phase + a * 0.87),
          0.7 * sin(e.phase + a),
        )
    }
    let spin = clamp((t - dodge) / 0.76)
    let angle = -bank - spin * PI * 2
    if (health > 0) {
      ship(
        'hero',
        px,
        py,
        9,
        heroScale,
        0.32,
        -bank * 0.42 + (demo ? 0.8 * Math.exp(-t * 0.88) : 0),
        angle,
      )
    }
    for (let mesh of Object.values(fleet))
      mesh.instanceMatrix.needsUpdate = true
    renderer.render(scene, cam)
    g.globalCompositeOperation = 'lighter'
    for (let [a, b, s] of dust) {
      let p = (t * (0.22 + s * 0.33) + b) % 1,
        r = (0.08 + p * p * 0.69) * Math.max(w, h)
      let u = cos(a),
        v = sin(a),
        X = w * 0.5 + u * r,
        Y = h * 0.39 + v * r
      line(X, Y, X + u * p * p * 13, Y + v * p * p * 13, '#b2d9ff65', 0.8)
    }
    for (let [i, a] of swarm.entries()) {
      let u = (a.u + t * a.speed) % 1,
        v = 0.12 + a.v * 0.49 + 0.12 * sin(t * 0.61 + a.u * 62) + oy
      let sx = a.sign > 0 ? u : 1 - u,
        color = a.sign > 0 ? ice : hot
      glow(sx * w, v * h, (2.55 * m) / a.z, color, 0.53)
      let p = (t * 1.6 + a.u * 13) % 1
      if (i < 38 && p < 0.68) {
        let X = (sx + a.sign * p * 0.61) * w,
          Y = (v + (0.36 - v) * p) * h
        bolt(
          X,
          Y,
          X + a.sign * 0.042 * w,
          Y + (0.36 - v) * 0.07 * h,
          color,
          0.52,
        )
      }
    }
    for (let e of enemies) {
      glow(e.x * w, e.y * h, e.boss ? 0.103 * m : 0.016 * m, hot, 0.68)
      if (e.flash) glow(e.x * w, e.y * h, 0.06 * m, '#ffaa32', 0.55)
    }
    for (let b of beams) {
      let k = b.life / b.max
      bolt(
        b.u * w,
        b.v * h,
        (b.u + (b.x - b.u) * k) * w,
        (b.v + (b.y - b.v) * k) * h,
        b.color,
        b.max > 0.2 ? 1.8 : 0.94,
      )
    }
    for (let e of effects) {
      let a = e.age,
        R = m * e.s,
        A = e.a * w,
        B = e.b * h
      g.globalAlpha = clamp(1 - a * 0.83)
      if (a < 0.38) glow(A, B, R * 0.26 * (1 - a * 2), '#ff8d24', 0.086)
      for (let j = 0; j < 28; j++) {
        let p = j * 57.23 + e.angle,
          L = R * a * (0.064 + (0.12 * (j % 7)) / 7),
          dx = L * cos(p),
          dy = L * sin(p) + a * a * R * 0.044
        line(A + dx, B + dy, A + dx * 0.85, B + dy * 0.85, '#ffab45', 1.4)
        if (j < 10) {
          g.globalAlpha = clamp((1 - a) * 0.73)
          glow(A + dx * 0.56, B + dy * 0.56, R * (0.047 - a * 0.031), '#ff520b')
        }
        if (j < 5) {
          let rad = R * (0.022 + 0.046 * a)
          g.globalCompositeOperation = 'source-over'
          g.globalAlpha = clamp(a * 3) * (1 - a * 0.77)
          g.drawImage(
            soot,
            A + dx * 0.36 - rad,
            B + dy * 0.4 - rad,
            rad * 2,
            rad * 2,
          )
          g.globalCompositeOperation = 'lighter'
          g.globalAlpha = clamp(1 - a)
        }
      }
      g.globalAlpha = 1
    }
    if (health) {
      g.save()
      for (let s of [-1, 1]) {
        let X = 0,
          Y = 0
        let nozzle = new T.Vector3(s * 0.78, 0, 2.3)
          .applyMatrix4(dummy.matrix)
          .project(cam)
        g.save()
        g.translate((1 + nozzle.x) * w * 0.5, (1 - nozzle.y) * h * 0.5)
        g.rotate(bank * 0.48)

        let len = m * (0.14 + 0.012 * sin(t * 65)) * cinematic
        let jet = g.createLinearGradient(0, 0, 0, len)
        jet.addColorStop(0, '#ffffff')
        jet.addColorStop(0.27, '#43eeffdf')
        jet.addColorStop(1, '#008aff00')
        g.fillStyle = jet
        g.beginPath()
        g.moveTo(-m * 0.012, 0)
        g.lineTo(m * 0.012, 0)
        g.lineTo(0, len)
        g.fill()
        glow(0, len * 0.45, 0.035 * m, '#007bff', len / (0.055 * m))
        g.globalAlpha = 1
        glow(X, Y, 0.061 * m, '#24acff')
        glow(X, Y, 0.11 * m, '#147cff', 0.065)
        g.restore()
      }
      g.restore()
      if (t - dodge < 0.85) ring(px * w, py * h, m * 0.15, ice, 2)
    }
    g.globalCompositeOperation = 'source-over'
    for (let q of shots) {
      let k = q.age / q.life,
        X = q.u * w,
        Y = q.v * h,
        p = k * k * k
      let a = q.a * w * (1 - p) + X * p,
        b = q.b * h * (1 - p) + Y * p
      glow(a, b, m * (0.024 + 0.065 * p), hot)
      if (!demo && k > 0.35) {
        ring(X, Y, m * 0.11, '#ff422aaa', 2)
        ring(X, Y, m * 0.11 * (1 - k), hot, 2)
      }
    }
    if (demo) cinema()
    else hud(target)
  }
  function cinema() {
    let a = time
    g.fillStyle = 'black'
    g.fillRect(0, 0, w, h * 0.088)
    g.fillRect(0, h * 0.912, w, h * 0.088)
    if (a > 20.45) {
      g.fillStyle = 'rgba(1,6,16,' + clamp((a - 20.45) * 1.35) + ')'
      g.fillRect(0, 0, w, h)
      if (a > 21) {
        text(
          'COSMOWR',
          w / 2,
          h * 0.52,
          Math.min(w * 0.125, h * 0.15),
          'white',
          'center',
          'Orbitron',
        )
        text('O R B I T A L   F L E E T', w / 2, h * 0.63, m * 0.032, ice)
      }
    } else {
      let title =
        a < 5
          ? '地球軌道、迎撃開始。'
          : a < 12
            ? '敵の包囲網を突破せよ。'
            : '敵旗艦、接近。'
      if (a < 4 || (a > 7 && a < 10.5) || (a > 13 && a < 16.5))
        text(title, w / 2, h * 0.966, m * 0.036)
    }
  }
  function hud(target) {
    let k = clamp(m / 560, 0.82, 1.34),
      pad = Math.max(15, w * 0.031),
      t = time
    if (t - hurt < 0.5) {
      g.fillStyle = 'rgba(255,38,0,' + 0.28 * (1 - (t - hurt) * 2) + ')'
      g.fillRect(0, 0, w, h)
    }
    for (let e of enemies) {
      let X = e.x * w,
        Y = e.y * h,
        s = e === target,
        r = s ? 22 * k : 15 * k,
        color = s ? '#ffb054' : '#ff564a'
      if (e.boss) r *= 1.55
      for (let i of [-1, 1])
        for (let j of [-1, 1]) {
          line(X + i * r, Y + j * r, X + i * r, Y + j * r * 0.55, color, 2)
          line(X + i * r, Y + j * r, X + i * r * 0.55, Y + j * r, color, 2)
        }
      if (s) text('LOCK', X, Y - r - 6, 14 * k, color)
      if (e.boss) {
        g.fillStyle = '#280d11'
        g.fillRect(0.29 * w, 0.107 * h, 0.42 * w, 7)
        g.fillStyle = hot
        g.fillRect(0.29 * w, 0.107 * h, (0.42 * w * e.hp) / 110, 7)
      }
    }
    let X = x * w,
      Y = y * h
    ring(X, Y, 26 * k, '#eaffff', 1.6)
    for (let s of [-1, 1]) {
      line(X + 18 * k * s, Y, X + 34 * k * s, Y, ice, 2)
      line(X, Y + 18 * k * s, X, Y + 34 * k * s, ice, 2)
    }
    ring(X, Y, 2, 'white', 2)
    text('WAVE  0' + stage + ' / 03', pad, 30 * k, 19 * k, ice, 'left')
    text(
      'SCORE  ' + String(points).padStart(6, 0),
      pad,
      52 * k,
      16 * k,
      'white',
      'left',
    )
    text(
      stage === 3 ? '旗艦を撃破' : '残り  ' + remaining + ' 機',
      w * 0.54,
      39 * k,
      16 * k,
    )
    if (opt.fps) text(fps + ' FPS', pad, 74 * k, 14 * k, ice, 'left')
    if (time - lastKill < 2.5 && combo > 1)
      text('× ' + combo + '  COMBO', w * 0.5, h * 0.21, 23 * k, '#ffbe6d')
    if (!finalAt && time - prev < 2.5) {
      text(
        ['', '迎撃開始', '敵増援を迎撃', '敵旗艦を破壊せよ'][stage],
        w / 2,
        h * 0.31,
        23 * k,
      )
      if (stage === 1)
        text('ドラッグで照準移動  /  自動射撃', w / 2, h * 0.37, 15 * k)
    }
    if (finalAt)
      text(win ? 'VICTORY' : 'SIGNAL LOST', w * 0.5, h * 0.46, m * 0.065)
    let bw = Math.min(0.29 * w, 215)
    for (let [i, n, c, val] of [
      [0, 'SHIELD', ice, shield / 60],
      [1, 'HULL', health < 30 ? hot : '#fff', health / 100],
    ]) {
      let y = h - (78 - i * 34) * k - Math.max(0, h * 0.018)
      text(n, pad, y, 14 * k, c, 'left')
      g.fillStyle = '#03111ad6'
      g.fillRect(pad, y + 5, bw, 6)
      g.fillStyle = c
      g.fillRect(pad, y + 5, bw * val, 6)
    }
    for (let [id, cd] of [
      ['roll', 3 - t + dodge],
      ['burst', 7 - t + salvo],
    ]) {
      let el = $(id)
      el.disabled = cd > 0
      let s = cd > 0 ? cd.toFixed(1) : ''
      if (el.lastElementChild.textContent !== s)
        el.lastElementChild.textContent = s
    }
  }
  function frame(now) {
    let dt = clamp((now - last) / 1000, 0, 0.1)
    last = now
    if (!state.paused) {
      frames++
      if (now - sample >= 1100) {
        fps = Math.round((1000 * frames) / (now - sample))
        sample = now
        frames = 0
        if (quality === 'auto') {
          let nextRatio = clamp(
            ratio * (fps < 52 ? 0.9 : fps > 90 ? 1.04 : 1),
            0.8,
            Math.min(1.55, devicePixelRatio),
          )
          if (Math.abs(nextRatio - ratio) > 0.015) {
            ratio = nextRatio
            renderSize()
          }
        }
      }
      let target = update(dt)
      draw(target)
      if (demo && time >= 24) {
        leave()
        return
      }
    }
    if (!state.ended) raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
  return state
}
