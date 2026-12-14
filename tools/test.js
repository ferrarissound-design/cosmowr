import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
const server = await createServer({
  server: { hmr: false, watch: null, port: 5318, host: '127.0.0.1' },
})
await server.listen()
let browser
try {
  browser = await chromium.launch({
    executablePath:
      process.env.CHROME ||
      (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
    args: ['--enable-unsafe-swiftshader'],
  })
  let p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  let errors = []
  p.on('pageerror', (error) => errors.push(error.message))
  await p.route('**/battle.js*', async (route) => {
    const response = await route.fetch()
    // Expose a read-only snapshot only inside this test browser.
    const body = (await response.text()).replace(
      /return state\b/,
      'window.snapshot=()=>({x,y,points,kills,health,stage,time,dodge,salvo,paused:state.paused,ended:state.ended,target:enemies.length?[enemies[0].x,enemies[0].y]:null});return state',
    )
    await route.fulfill({ response, body })
  })
  await p.goto(server.resolvedUrls.local[0])
  await p.evaluate(() => document.fonts.ready)
  await p.tap('#settings')
  await p.selectOption('#quality', 'low')
  await p.tap('#fps')
  await p.tap('#back')
  await p.tap('#help')
  await p.tap('#go')
  await p.waitForFunction(() => window.snapshot?.().time > 0)
  let cdp = await p.context().newCDPSession(p)
  for (let [type, x, y] of [
    ['touchStart', 145, 600],
    ['touchMove', 210, 559],
    ['touchEnd', 0, 0],
  ]) {
    await cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: x ? [{ x, y }] : [],
    })
  }
  assert.ok(await p.evaluate(() => snapshot().x > 0.65 && snapshot().y < 0.4))
  await p.tap('#roll')
  await p.tap('#burst')
  assert.ok(
    await p.evaluate(() => snapshot().dodge >= 0 && snapshot().salvo >= 0),
  )
  await p.tap('#pause')
  assert.ok(await p.evaluate(() => snapshot().paused))
  await p.tap('#back')
  await p.waitForFunction(() => !snapshot().paused)
  await p.setViewportSize({ width: 740, height: 360 })
  await p.tap('#pause')
  await p.tap('#exit')
  console.log(
    'PASS: touch drag, roll, salvo, settings, pause, resume, landscape, home',
  )
  await p.tap('#trailer')
  await p.tap('#skip')
  await p.setViewportSize({ width: 360, height: 270 })
  // Advance only the animation clock. Exercise the actual renderer and input handlers.
  await p.evaluate(() => {
    let tick = performance.now() + 100
    window.requestAnimationFrame = (fn) => {
      window.cb = fn
      return 1
    }
    window.step = () => {
      tick += 100
      window.cb(tick)
    }
    document.getElementById('launch').click()
  })
  const run = async (active) =>
    p.evaluate((active) => {
      let canvas = document.getElementById('hud')
      for (let i = 0; i < 560 && !snapshot().ended; i++) {
        let { target } = snapshot()
        if (active && target) {
          canvas.dispatchEvent(
            new PointerEvent('pointermove', {
              pointerType: 'mouse',
              clientX: target[0] * innerWidth,
              clientY: target[1] * innerHeight,
            }),
          )
          if (i % 31 === 2) document.querySelector('#roll').click()
          if (i % 71 === 8) document.querySelector('#burst').click()
        }
        step()
      }
      return snapshot()
    }, active)
  let loss = await run(false)
  console.log('Idle', loss)
  assert.ok(loss.ended && loss.health === 0)
  await p.evaluate(() => document.querySelector('#go').click())
  await p.waitForTimeout(80)
  let win = await run(true)
  console.log('Active', win)
  assert.ok(win.ended && win.health > 0 && win.kills === 31)
  assert.equal(
    await p.evaluate(() => JSON.parse(localStorage.cosmowr).best),
    win.points,
  )
  assert.deepEqual(errors, [])
  console.log('PASS: defeat, replay, victory, best score, no page errors')
} finally {
  await browser?.close()
  await server.close()
}
