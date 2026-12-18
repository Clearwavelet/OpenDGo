// Trusted route author code is compiled once. OpenDGo supplies the runtime Three.js instance.
import { rolldown } from 'rolldown'
import { readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
const repo = fileURLToPath(new URL('../', import.meta.url))
const dir = resolve(
  process.argv[2] ||
    process.env.OPENDGO_PROJECT ||
    resolve(repo, JSON.parse(readFileSync(join(repo, 'opendgo.json'))).project),
)
const read = (file) => JSON.parse(readFileSync(join(dir, file), 'utf8'))
const project = read('project.json'),
  manifest = read('package/route.json')
if (project.id !== manifest.id || manifest.version !== 1) throw Error('Route id/version mismatch')
const out = (file) => join(dir, 'package', file)
if (project.streets) manifest.streets = read(project.streets)
if (project.track) {
  const mod = await rolldown({ input: join(dir, project.track), external: ['three'], platform: 'node' })
  const file = join(dir, 'work/buildings/track.mjs')
  await mod.write({ file, format: 'es' })
  const { curve, frame, length, stations, tunnels, envelope, reviewOffset } = await import(
    pathToFileURL(file)
  )
  if (project.review && reviewOffset)
    writeFileSync(
      join(dir, 'work/buildings/review.json'),
      JSON.stringify(
        Array.from({ length: Math.ceil(length) + 1 }, (_, i) => {
          const [x, y] = reviewOffset(i)
          return frame(i).at(x, y).toArray()
        }),
      ),
    )
  if (envelope)
    writeFileSync(
      join(dir, 'work/buildings/envelope.json'),
      JSON.stringify(Array.from({ length: Math.ceil(length) + 1 }, (_, i) => envelope(i))),
    )
  if (stations) manifest.stations = stations
  if (tunnels) manifest.lighting = { ...manifest.lighting, tunnels }

  writeFileSync(out(manifest.alignment), JSON.stringify(curve.points.map((p) => p.toArray())))
  writeFileSync(
    join(dir, 'work/buildings/route.json'),
    JSON.stringify(Array.from({ length: Math.ceil(length) + 1 }, (_, i) => frame(i).center.toArray())),
  )
}
if (project.scene) {
  const bundle = await rolldown({
    input: join(dir, project.scene),
    external: ['three', 'three/addons/utils/BufferGeometryUtils.js'],
  })
  const {
    output: [chunk],
  } = await bundle.generate({
    format: 'iife',
    name: 'authored',
    globals: { three: 'THREE', 'three/addons/utils/BufferGeometryUtils.js': 'geometryUtils' },
  })
  writeFileSync(
    out('scene.js'),
    `export function mount(THREE, geometryUtils, base, scene, context) {\n${chunk.code}\nauthored.setAssetBase(base); return authored.mount(scene, context)\n}\n`,
  )
}
if (project.review) {
  const { start, fps, anchors, legacy, verticalFov, height, pitch } = read(project.review)
  if (!manifest.pov || anchors[0][0] !== start || !(fps > 0)) throw Error('Invalid POV configuration')
  const metres = []
  for (let i = 1; i < anchors.length; i++) {
    const [a, x] = anchors[i - 1],
      [b, y] = anchors[i]
    const n = Math.round((b - start) * fps) - metres.length
    if (n <= 0 || x < y) throw Error('Expected chronological inbound anchors')
    for (let k = 0; k < n; k++) metres.push(+(x + ((y - x) * k) / n).toFixed(3))
  }
  if (legacy) {
    const tail = read(legacy.file)
    if (legacy.start !== anchors.at(-1)[0] || tail[0] !== anchors.at(-1)[1])
      throw Error('POV join mismatch')
    metres.push(...tail)
  } else metres.push(anchors.at(-1)[1])
  if (metres.some((m, i) => !Number.isFinite(m) || m < 0 || m > metres[i - 1]))
    throw Error('Invalid inbound distance')
  Object.assign(manifest.pov, {
    start,
    fps,
    verticalFov,
    height,
    pitch,
    limit: metres[0],
    from: manifest.stations.length - 1,
    to: 0,
    cameraShift: 0,
  })
  writeFileSync(out(manifest.pov.metres), JSON.stringify(metres))
}
if (project.track || project.streets || project.review)
  writeFileSync(out('route.json'), JSON.stringify(manifest, null, 2) + '\n')
if (!project.review && manifest.pov && existsSync(join(dir, 'source/data/pov.json')))
  copyFileSync(join(dir, 'source/data/pov.json'), out(manifest.pov.metres))
const points = read('package/' + manifest.alignment)
if (points.length < 2 || points.some((p) => p.length !== 3 || !p.every(Number.isFinite)))
  throw Error('Invalid alignment')
console.log('Packed', manifest.id, points.length, 'control points')
