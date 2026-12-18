import { chromium } from 'playwright-core'
import { readFileSync, mkdirSync, existsSync } from 'node:fs'
import { resolve, join } from 'node:path'
const read = (f) => JSON.parse(readFileSync(f, 'utf8'))
const root = resolve(process.env.OPENDGO_PROJECT || read('opendgo.json').project)
const project = read(join(root, 'project.json'))
const manifest = read(join(root, 'package/route.json')),
  metres = read(join(root, 'package', manifest.pov.metres))
const cfg = project.review
  ? read(join(root, project.review))
  : { ...manifest.pov, checkpoints: read(join(root, 'layout.json')).checkpoints }
const out = join(root, 'output/route/compare', process.argv[2] || 'sim')
mkdirSync(out, { recursive: true })
const url = new URL(process.env.REVIEW_URL || 'http://localhost:4186/')
url.searchParams.set('route', project.id)
url.searchParams.set('survey', '1')
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const errors = []
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } })
  page.on('console', (m) => {
    if (m.type() === 'error' && m.text().includes('Shader Error')) errors.push(Error(m.text()))
  })
  page.on('pageerror', (e) => errors.push(e))
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) errors.push(new Error(r.url()))
  })
  await page.goto(url.href, { waitUntil: 'networkidle', timeout: 90000 })
  await page.waitForFunction(() => Number(document.querySelector('#seek')?.max) > 100)
  const active = await page.evaluate(
    async () =>
      (
        await (
          await fetch('./routes/' + new URLSearchParams(location.search).get('route') + '/route.json')
        ).json()
      ).pov,
  )
  if (active.start !== cfg.start || active.verticalFov !== cfg.verticalFov) throw Error('Stale route preview')
  await page.addStyleTag({ content: 'body > :not(canvas){visibility:hidden!important}' })
  const survey = join(root, 'output/route/compare/gaps/survey.json')
  const layout = join(root, 'layout.json')
  const section = existsSync(layout) && read(layout).sections?.[process.argv[2]]
  const checks = new Set(section || cfg.checkpoints)
  if (!section && existsSync(survey)) for (const r of read(survey).samples) checks.add(r.frame / cfg.fps)
  for (const t of process.argv.length > 3
    ? process.argv.slice(3).map(Number)
    : [...checks].sort((a, b) => a - b)) {
    const m = metres[Math.round((t - cfg.start) * cfg.fps)]
    if (m == null) throw Error('Missing distance ' + t)
    await page.locator('#seek').evaluate(
      (el, { v, t }) => {
        el.dataset.povTime = String(t)
        el.value = v
        el.dispatchEvent(new Event('input'))
      },
      { v: m, t },
    )
    await page.waitForTimeout(450)
    await page.waitForLoadState('networkidle')
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))),
    )
    await page.screenshot({ path: join(out, t + '.jpg'), quality: 92, timeout: 60000 })
    if (errors.length) throw errors[0]
    console.log(t, m)
  }
} finally {
  await browser.close()
}
