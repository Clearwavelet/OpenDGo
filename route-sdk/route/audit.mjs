// Replay the renderer on actual packaged meshes. No browser, GPU or model server.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { dressWalls } from '../railway/Buildings.ts'
const read = (p) => JSON.parse(readFileSync(p, 'utf8'))
const root = resolve(process.env.OPENDGO_PROJECT || read('opendgo.json').project)
const out = join(root, 'output/route')
const dest = join(out, read(join(out, 'current.json')).directory)
const report = read(join(dest, 'published.json'))
const rows = Object.entries(report.audit).map(([id, r]) => ({ id, ...r, windows: 0, profileWindows: 0 }))
const route = read(join(root, 'work/buildings/route.json'))
  .filter((_, i) => i % 15 === 0)
  .map((p) => new Vector3(...p))
const loader = new GLTFLoader()
for (const key of new Set(rows.map((r) => r.tile).filter(Boolean))) {
  const buf = readFileSync(join(root, 'package/extension', key + '.glb'))
  const { scene } = await loader.parseAsync(
    buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length),
    '',
  )
  const owners = new Map()
  for (const record of rows.filter((r) => r.tile === key)) {
    for (let t = record.first; t < record.first + record.count; t++) {
      assert(!owners.has(t))
      owners.set(t, record)
    }
  }
  let checked = false
  scene.traverse((obj) => {
    if (obj.material?.name !== 'wall') return
    const g = obj.geometry
    const profiles = g.userData.facades
    assert.equal(g.userData.styles.at(-1)[0], g.index.count / 3)
    for (const t of Object.keys(profiles)) assert(+t >= 0 && +t < g.index.count / 3)
    const panes = [],
      ledges = []
    dressWalls(obj, route, panes, ledges, [], [], (t) => {
      const r = owners.get(t)
      if (!r) return
      r.windows++
      if (profiles[t]) r.profileWindows++
    })
    for (const list of [panes, ledges]) for (const m of list) assert(m.elements.every(Number.isFinite))
    checked = true
  })
  assert(checked)
}
const totals = {}
for (const r of rows) {
  const t = (totals[r.reason] ??= { buildings: 0, withWindows: 0, withProfileWindows: 0 })
  t.buildings++
  if (r.windows) t.withWindows++
  if (r.profileWindows) t.withProfileWindows++
}
writeFileSync(join(dest, 'render-audit.json'), JSON.stringify({ totals, rows }, null, 2))
console.log(totals)
