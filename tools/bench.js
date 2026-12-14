import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
const b = await chromium.launch({
  executablePath:
    process.env.CHROME ||
    (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await b.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
  })
  p.on('pageerror', console.error)
  await p.goto(process.env.URL || 'http://localhost:3000')
  await p.evaluate(() => document.fonts.ready)
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await p.context().setOffline(true)
  await p.reload()
  await p.waitForSelector('#launch')
  console.log('Offline reload OK')
  await p.tap('#launch')
  await p.waitForTimeout(1600)
  const result = await p.evaluate(async () => {
    const gl = document.getElementById('game').getContext('webgl2')
    const renderer = gl.getParameter(
      gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL,
    )
    let start = performance.now(),
      previous = start,
      samples = []
    do {
      await new Promise(requestAnimationFrame)
      const now = performance.now()
      samples.push(now - previous)
      previous = now
    } while (previous - start < 8500)
    samples.sort((a, b) => a - b)
    return {
      renderer,
      frames: samples.length,
      averageFPS: (1000 * samples.length) / (previous - start),
      p95ms: samples[Math.floor(samples.length * 0.95)],
      size: [gl.drawingBufferWidth, gl.drawingBufferHeight],
    }
  })
  console.log(result)
} finally {
  await b.close()
}
