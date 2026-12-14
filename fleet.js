import * as T from 'three'

// Build a single, flat-shaded vertex-colored hull per class. -Z points forward.
export function hull(kind) {
  const v = [],
    c = []
  let seed = 31
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function face(color, ...pts) {
    const col = new T.Color(color)
    for (let i = 1; i < pts.length - 1; i++)
      for (let p of [pts[0], pts[i], pts[i + 1]]) {
        v.push(...p)
        c.push(...col.toArray())
      }
  }
  function slab(color, poly, y, h) {
    const level = (k) => poly.map(([x, z]) => [x, k, z])
    let a = level(y + h),
      b = level(y - h)
    face(color, ...a)
    face(color, ...b)
    for (let i = 0; i < a.length; i++) {
      let j = (i + 1) % a.length
      face(color, a[i], a[j], b[j], b[i])
    }
  }
  function box(col, x, y, z, w, h, d) {
    slab(
      col,
      [
        [x - w, z - d],
        [x + w, z - d],
        [x + w, z + d],
        [x - w, z + d],
      ],
      y,
      h,
    )
  }
  function tube(col, x, y, z, r, end, s = r, ratio = 1, n = 12) {
    let ring = (k, a) =>
      Array.from({ length: n }, (_, i) => [
        x + a * Math.cos((i * 6.283) / n),
        y + ratio * a * Math.sin((i * 6.283) / n),
        k,
      ])
    let A = ring(z, r),
      B = ring(end, s)
    for (let i = 0; i < n; i++) {
      let j = (i + 1) % n
      face(col, A[i], A[j], B[j], B[i])
    }
    face(col, ...A)
    face(col, ...B)
  }
  const dark = 0x192332,
    gray = 0x576579,
    ivory = 0xd6dbe0,
    red = 0xf54b16,
    black = 0x060f1a
  if (kind === 'distantAlly' || kind === 'distantEnemy') {
    const friendly = kind === 'distantAlly'
    const paint = friendly ? ivory : 0x953434
    const nose = [0, 0, -3],
      ridge = [0, 0.72, 1.4],
      tail = [0, -0.4, 1.4]
    for (const sign of [-1, 1]) {
      const tip = [
        sign * (friendly ? 3.4 : 2.5),
        friendly ? 0 : 0.88,
        friendly ? 1.65 : -1.15,
      ]
      face(paint, nose, tip, ridge)
      face(gray, nose, tip, tail)
      face(dark, ridge, tip, tail)
    }
  } else if (kind === 'distantCarrier') {
    box(gray, 0, 0, 0, 2, 1, 10)
    box(dark, 0, 0, 2, 3.6, 0.8, 7)
    box(gray, 0, 1.25, 3.5, 1.5, 1.4, 2)
    for (let side of [-1, 1]) {
      box(gray, side * 3, 0.4, 4, 1.6, 0.85, 5)
      box(ivory, side * 4.62, 0.48, 4, 0.06, 0.07, 4.85)
      for (let i = 0; i < 6; i++)
        box(0xffae41, side * 4.65, 0.1, i * 1.2, 0.04, 0.06, 0.33)
    }
  } else if (kind === 'hero' || kind === 'ally') {
    let hero = kind === 'hero'
    tube(ivory, 0, 0, -3.5, 0.06, 0.1, 0.62, 0.69)
    tube(gray, 0, 0, 0.1, 0.62, 1.9, 0.35, 0.65)
    tube(black, 0, 0.23, -2, 0.04, -0.75, 0.39, 0.87)
    tube(0x153450, 0, 0.23, -0.75, 0.39, 0.38, 0.24, 0.87)
    tube(ivory, 0, 0.23, 0.38, 0.26, 1.55, 0.09, 0.95)
    for (let s of [-1, 1]) {
      const wing = (col, arr, y, h) =>
        slab(
          col,
          arr.map(([x, z]) => [x * s, z]),
          y,
          h,
        )
      wing(
        gray,
        [
          [0.35, -1.6],
          [3.48, 1.48],
          [3.48, 1.8],
          [0.4, 1.47],
        ],
        -0.06,
        0.09,
      )
      wing(
        ivory,
        [
          [0.36, -1.59],
          [3.4, 1.46],
          [3.4, 1.7],
          [0.42, 1.18],
        ],
        0.05,
        0.045,
      )
      wing(
        red,
        [
          [2.36, 0.38],
          [2.69, 0.73],
          [2.53, 1.56],
          [2.23, 1.5],
        ],
        0.1,
        0.009,
      )
      wing(
        dark,
        [
          [0.83, -0.85],
          [1.74, 0.06],
          [1.45, 1.6],
          [0.75, 1.6],
        ],
        0.13,
        0.06,
      )
      wing(
        ivory,
        [
          [0.97, -0.75],
          [1.6, -0.05],
          [1.36, 1.52],
          [0.99, 1.55],
        ],
        0.21,
        0.022,
      )
      wing(
        red,
        [
          [0.42, -1.84],
          [0.78, -1.23],
          [0.74, 0.16],
          [0.5, 0.1],
        ],
        0.32,
        0.025,
      )
      let x = 0.78 * s
      tube(ivory, x, 0, -1.68, 0.09, 0.6, 0.49)
      tube(dark, x, 0, 0.58, 0.455, 2.14, 0.38)
      tube(gray, x, 0, 1.92, 0.427, 2.25, 0.39)
      tube(black, x, 0, 2.26, 0.34, 2.27, 0.34)
      tube(0x78eeff, x, 0, 2.27, 0.27, 2.29, 0.27)
      tube(dark, s * 3.35, 0, 1, 0.04, 1.86, 0.09)
      for (let i = 0; i < 2; i++) {
        let k = s * (1.08 + i * 0.045)
        face(
          i ? ivory : gray,
          [k, 0.19, 0.1],
          [k + s * 0.61, 1.37, 1.7],
          [k + s * 0.64, 1.42, 2.14],
          [k, 0.18, 1.64],
        )
        face(
          red,
          [k + s * 0.49, 1.12, 1.4],
          [k + s * 0.61, 1.37, 1.7],
          [k + s * 0.64, 1.42, 2.14],
          [k + s * 0.51, 1.15, 2.04],
        )
      }
      if (hero) {
        for (let i = 0; i < 10; i++) {
          tube(
            i % 3 === 0 ? gray : dark,
            x,
            0,
            0.55 + i * 0.133,
            0.464 - i * 0.006,
            0.62 + i * 0.133,
            0.454 - i * 0.006,
          )
          box(gray, s * 0.29, 0.32, 0.53 + i * 0.13, 0.095, 0.035, 0.035)
          box(dark, s * 1.79, 0.105, 0.51 + i * 0.066, 0.144, 0.01, 0.018)
        }
        for (let i = 0; i < 16; i++) {
          let a = (i * Math.PI) / 8
          box(
            gray,
            x + 0.396 * Math.cos(a),
            0.396 * Math.sin(a),
            2.03,
            0.043,
            0.043,
            0.14,
          )
        }
        for (let i = 0; i < 5; i++)
          wing(
            gray,
            [
              [1.2 + i * 0.26, -0.66 + i * 0.26],
              [1.22 + i * 0.26, -0.64 + i * 0.26],
              [1.7 + i * 0.26, 1.37 + i * 0.06],
              [1.68 + i * 0.26, 1.37 + i * 0.06],
            ],
            0.104,
            0.003,
          )
      }
    }
  } else if (kind === 'enemy') {
    tube(gray, 0, 0, -1.7, 0.19, 0.5, 0.84, 0.72, 7)
    tube(dark, 0, 0, 0.5, 0.84, 1.9, 0.31, 0.72, 7)
    box(0xff2211, 0, 0, -1.71, 0.28, 0.1, 0.05)
    for (let s of [-1, 1]) {
      for (let t of [-1, 1]) {
        let a = [s * 0.34, 0, -0.72],
          b = [s * 2.4, t * 0.9, -1.12],
          d = [s * 1.45, t * 0.76, 1.37],
          e = [s * 0.42, 0, 1]
        face(t === 1 ? 0x973033 : dark, a, b, d, e)
        face(gray, b, [s * 2.4, t * 0.64, -0.69], d)
        face(red, b, [s * 1.84, t * 0.69, -0.96], [s * 2.14, t * 0.85, 0.06])
      }
      tube(dark, s * 1.35, 0, -1.88, 0.08, 1.32, 0.34, 1, 6)
      tube(red, s * 1.35, 0, -1.88, 0.097, -1.48, 0.127, 1, 6)
    }
  } else {
    // Armoured decks and superstructure of the fleet carriers.
    let boss = kind === 'boss'
    box(dark, 0, 0, 0, 2.1, 0.81, 10)
    for (let s of [-1, 1]) {
      for (let i = 0; i < 9; i++) {
        let w = 1.2 + Math.min(2.8, i * 0.64)
        box(gray, s * w * 0.48, 0, -9 + i * 2.2, w * 0.52, 1.06, 1.03)
        box(dark, s * w, 0.02, -9 + i * 2.2, 0.24, 0.59, 1.072)
        box(
          boss ? 0xfd3114 : 0xadc9df,
          s * w,
          0.63,
          -9 + i * 2.2,
          0.26,
          0.07,
          0.85,
        )
        box(0x89929c, s * w * 0.52, 1.09, -9 + i * 2.2, w * 0.48, 0.12, 0.98)
        for (let j = 0; j < 9; j++) {
          box(
            rand() < 0.5 ? dark : gray,
            s * rand() * w,
            1.21,
            -9 + i * 2.2 + rand() * 1.7 - 0.8,
            rand() * 0.48,
            rand() * 0.28,
            0.24,
          )
          box(
            rand() < 0.5 ? ivory : 0xffae41,
            s * (w + 0.26),
            rand() * 0.51 - 0.28,
            -10 + i * 2.2 + j * 0.23,
            0.02,
            0.04,
            0.065,
          )
        }
      }
      box(dark, 2.9 * s, 0.04, 4, 1.8, 0.76, 4.7)
      tube(gray, s * 2.8, 0, 7, 1.36, 11, 1)
      tube(0x80ccff, s * 2.8, 0, 11, 0.82, 11.1, 0.82)
    }
    box(gray, 0, 1.5, 4, 1.6, 0.7, 3)
    box(dark, 0, 2.42, 4, 1.25, 0.29, 1.5)
    box(gray, 0, 2.85, 4, 1.56, 0.17, 1.67)
    for (let i = 0; i < 9; i++)
      box(gray, rand() * 2 - 1, 3, rand() * 2 + 3, 0.04, rand() * 1.6, 0.04)
    if (boss) {
      box(black, 0, 0, -10, 1.46, 1.12, 0.4)
      tube(0xff330a, 0, 0, -10.43, 0.93, -10.52, 0.93)
    }
  }
  let geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(c, 3))
  geo.computeVertexNormals()
  const uv = [],
    norm = geo.attributes.normal
  for (let i = 0; i < norm.count; i++) {
    let a = Math.abs(norm.getX(i)),
      b = Math.abs(norm.getY(i)),
      d = Math.abs(norm.getZ(i))
    let [x, y, z] = v.slice(3 * i, 3 * i + 3)
    uv.push((a > b && a > d ? y : x) * 0.24, (d > b && d > a ? y : z) * 0.24)
  }
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  if (kind === 'boss') geo.translate(0, 0, 10.52)
  return geo
}

// One shared, mipmapped atlas keeps distant hulls from shimmering.
export function armour() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')
  let seed = 82
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  g.fillStyle = '#646773'
  g.fillRect(0, 0, 512, 512)
  for (let y = 0; y < 512; y += 64) {
    for (let x = 0; x < 512;) {
      const w = rand() > 0.5 ? 128 : 64
      let b = 202 + rand() * 52
      g.fillStyle = 'rgb(' + b + ',' + b + ',' + Math.min(255, b + 5) + ')'
      g.fillRect(x + 1, y + 1, w - 2, 62)
      g.fillStyle = '#FFFFFF95'
      g.fillRect(x + 2, y + 2, w - 4, 1)
      g.fillStyle = '#3a424daa'
      for (let u of [x + 5, x + w - 6])
        for (let v of [y + 4, y + 57]) g.fillRect(u, v, 2, 2)
      if (rand() > 0.68)
        for (let i = 0; i < 6; i++) g.fillRect(x + 11 + i * 4, y + 9, 2, 9)
      if (rand() > 0.6) {
        g.fillRect(x + w - 24, y + 45, 14, 3)
        g.fillRect(x + w - 21, y + 50, 11, 1)
      }
      x += w
    }
  }
  for (let i = 0; i < 16000; i++) {
    g.fillStyle = rand() < 0.5 ? '#00000020' : '#ffffff44'
    g.fillRect(rand() * 512, rand() * 512, 1, rand() * 3)
  }
  const tex = new T.CanvasTexture(c)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
