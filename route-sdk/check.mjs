import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { CatmullRomCurve3, Vector3 } from 'three'
const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
const dir = process.argv[2] || 'OpenDGo/public/routes'
const index = read(join(dir, 'index.json'))
assert(index.routes.some((r) => r.id === index.default))
assert.equal(new Set(index.routes.map((r) => r.id)).size, index.routes.length)
for (const entry of index.routes) {
  assert.match(entry.id, /^[a-z0-9_-]+$/i)
  const path = process.argv[2] ? join(dir, entry.id) : join('Routes', entry.id, 'package')
  const route = read(join(path, 'route.json'))
  assert.equal(route.version, 1)
  assert.equal(entry.id, route.id)
  const points = read(join(path, route.alignment))
  assert(points.length >= 2 && points.every((p) => p.length === 3 && p.every(Number.isFinite)))
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)))
  curve.arcLengthDivisions = 16000
  const length = curve.getLength()
  assert(route.stations.length >= 2)
  let last = -1
  for (const { m } of route.stations) {
    assert(m >= 0 && m <= length && m > last)
    last = m
  }
  for (const [start, end] of route.lighting?.tunnels ?? []) {
    assert(start >= 0 && start < end && end <= length, 'Invalid tunnel interval')
  }
  if (route.streets) {
    const { ids, chunk } = route.streets
    assert(chunk > 0 && ids.length > 0 && new Set(ids).size === ids.length)
    const row = (p, n) => p.length === n && p.every(Number.isFinite)
    const poles = new Set(),
      endpoints = []
    for (const id of ids) {
      assert(Number.isInteger(id) && id >= 0 && id * chunk <= length)
      const data = read(join(path, 'streets', id + '.json'))
      for (const [w, pts] of data.roads) assert(w > 0 && pts.length >= 2 && pts.every((p) => row(p, 7)))
      for (const p of data.plants) assert(row(p, 4) && p[3] > 0)
      for (const p of data.cars)
        assert(row(p, 7) && [0, 1, 2].includes(p[5]) && Number.isInteger(p[6]) && p[6] >= 0 && p[6] < 10)
      for (const p of data.poles) {
        assert(row(p, 6))
        poles.add(JSON.stringify(p))
      }
      for (const span of data.wires) {
        assert(span.length === 2)
        endpoints.push(...span)
      }
    }
    for (const p of endpoints) assert(p[4] !== 3 && poles.has(JSON.stringify(p)), 'Invalid wire anchor')
  }
  if (entry.scene) assert(existsSync(join(path, 'scene.js')))
  if (route.pov) assert(read(join(path, route.pov.metres)).includes(0))
  for (const asset of route.models ?? []) assert(existsSync(join(path, asset)))
  for (const tiles of [route.tiles, route.enhancedTiles].filter(Boolean)) {
    const file = join(path, tiles)
    const visit = (node) => {
      if (node.content?.uri) assert(existsSync(join(file, '..', node.content.uri)), node.content.uri)
      for (const child of node.children ?? []) visit(child)
    }
    visit(read(file).root)
  }
  console.log(entry.id, length.toFixed(1) + ' m', route.stations.length + ' stops')
}
