// Run against Vite: node route-sdk/route/profile-streaming.mjs http://localhost:5199
// Instrument development code in the test page only. Render time is CPU submission, not GPU duration.
import { chromium } from 'playwright-core'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  for (const [route, boundary] of [
    ['odakyu', 6306],
    ['enoden', 3060],
  ]) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.route('**/src/main.ts*', async (req) => {
      const response = await req.fetch()
      const body = (await response.text())
        .replace(
          'renderer.setAnimationLoop((now) => {',
          `
        renderer.info.autoReset=false
        const rows=window.profileRows=[]
        let lastT=0
        renderer.setAnimationLoop((now) => {
          renderer.info.reset()
          const t0=performance.now()
          d=${boundary}-30+Math.min(65,Math.max(0,rows.length-60))
        `,
        )
        .replace(
          'environment(worldM, operation)',
          `
          const t1=performance.now()
          environment(worldM, operation)
          const t2=performance.now()
        `,
        )
        .replace(
          'renderCab(scene, dt)',
          `
          const t3=performance.now()
          renderCab(scene, dt)
          rows.push([now-lastT,t1-t0,t2-t1,t3-t2,performance.now()-t3,renderer.info.render.calls,d])
          lastT=now
        `,
        )
      await req.fulfill({ response, body })
    })
    const url = new URL(process.argv[2] ?? 'http://localhost:5173')
    url.search = new URLSearchParams({ route, survey: '1' })
    await page.goto(url.href)
    await page.waitForFunction(() => window.profileRows?.length >= 140, null, { timeout: 90000 })
    const rows = await page.evaluate(() => window.profileRows.slice(50, 140))
    if (errors.length) throw Error(errors.join('\n'))
    console.log(route, boundary, 'm · 90 frames · ms except draw calls')
    console.table(
      ['frame interval', 'simulation', 'environment', 'tiles and UI', 'render submission', 'draw calls'].map(
        (metric, i) => {
          const sorted = [...rows].sort((a, b) => a[i] - b[i])
          const [median, p95, max] = [45, 85, 89].map((j) => +sorted[j][i].toFixed(2))
          return { metric, median, p95, max, peakMetres: sorted[89][6] }
        },
      ),
    )
    await page.close()
  }
} finally {
  await browser.close()
}
