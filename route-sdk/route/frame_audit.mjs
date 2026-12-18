// Sample one driver view for each decoded frame. Keep only small analysis images.
import { chromium } from 'playwright-core'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
const root = resolve(process.env.OPENDGO_PROJECT)
const read = (f) => JSON.parse(readFileSync(join(root, f), 'utf8'))
const tag = process.argv[2]
const points = read('layout.json').sections[tag]
const route = read('package/route.json'),
  pov = route.pov
const positions = read('package/' + pov.metres)
const file = join(root, read('project.json').video)
const out = join(root, 'output/route/compare', tag, 'audit')
mkdirSync(out, { recursive: true })
const begin = Math.min(...points),
  end = Math.max(...points)
const raw = execFileSync(
  'ffprobe',
  [
    '-loglevel',
    'error',
    '-read_intervals',
    begin + pov.offset + '%' + (end + pov.offset + 0.1),
    '-select_streams',
    'v:0',
    '-show_entries',
    'frame=best_effort_timestamp_time',
    '-of',
    'csv=p=0',
    file,
  ],
  { encoding: 'utf8' },
)
const frames = raw
  .split('\n')
  .map((s) => parseFloat(s) - pov.offset)
  .filter((t) => t >= begin && t <= end)
  .map((t) => {
    const u = (t - pov.start) * pov.fps,
      i = Math.floor(u),
      m = positions[i] + (u - i) * (positions[i + 1] - positions[i])
    if (!Number.isFinite(m)) throw Error('outside calibration')
    return { t, m }
  })
if (!frames.length || frames.at(-1).t < end - 0.1) throw Error('missing timestamps')
const url = new URL(process.env.REVIEW_URL || 'http://localhost:5199')
url.searchParams.set('route', route.id)
url.searchParams.set('survey', '1')
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e))
  await page.goto(url.href, { waitUntil: 'networkidle' })
  await page.waitForFunction(() => Number(document.querySelector('#seek')?.max) > 100)
  for (let i = 0; i < frames.length; i += 50) {
    const data = await page.evaluate(
      async (batch) => {
        const el = document.querySelector('#seek'),
          canvas = document.querySelector('body > canvas')
        const output = document.createElement('canvas')
        output.width = 224
        output.height = 126
        const ctx = output.getContext('2d')
        const result = []
        await new Promise((resolve) => requestAnimationFrame(resolve))
        for (const { t, m } of batch) {
          el.value = m
          el.dataset.povTime = t
          el.dispatchEvent(new Event('input'))
          await new Promise((resolve) =>
            requestAnimationFrame(() => {
              ctx.drawImage(canvas, 0, 0, 224, 126)
              result.push(output.toDataURL('image/jpeg', 0.85).split(',')[1])
              resolve()
            }),
          )
        }
        return result
      },
      frames.slice(i, i + 50),
    )
    if (errors.length) throw errors[0]
    data.forEach((jpg, j) => writeFileSync(join(out, i + j + '.jpg'), Buffer.from(jpg, 'base64')))
    console.log(i + data.length, '/', frames.length)
  }
  writeFileSync(join(out, 'frames.json'), JSON.stringify(frames))
} finally {
  await browser.close()
}
