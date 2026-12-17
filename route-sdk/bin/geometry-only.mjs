// Repack the local, uncompressed PLATEAU export. Run on a separate source folder.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
const src = process.argv[2],
  dest = resolve(process.env.OPENDGO_PROJECT || JSON.parse(readFileSync('opendgo.json')).project, 'package/plateau')
if (!src || resolve(src) === resolve(dest)) throw Error('Supply the original tile folder separately')
function word(x) {
  const b = Buffer.alloc(4)
  b.writeUInt32LE(x)
  return b
}
for (const name of readdirSync(src).filter((n) => n.endsWith('.glb'))) {
  const file = readFileSync(resolve(src, name)),
    start = 28 + file.readUInt32LE(12)
  const j = JSON.parse(file.subarray(20, start - 8))
  const accessors = [],
    views = [],
    parts = []
  let size = 0
  function keep(i) {
    const a = j.accessors[i],
      v = j.bufferViews[a.bufferView]
    if (v.byteStride || a.byteOffset || v.byteLength % 4) throw Error(name)
    parts.push(file.subarray(start + v.byteOffset, start + v.byteOffset + v.byteLength))
    const bufferView = views.push({ ...v, byteOffset: size }) - 1
    size += v.byteLength
    return accessors.push({ ...a, bufferView }) - 1
  }
  for (const mesh of j.meshes)
    for (const p of mesh.primitives) {
      p.attributes = { POSITION: keep(p.attributes.POSITION) }
      p.indices = keep(p.indices)
    }
  for (const k of ['images', 'textures', 'samplers', 'extensionsUsed', 'extensionsRequired']) delete j[k]
  j.materials = j.materials.map(({ name }) => {
    const color =
      name === 'roof' ? [0.31, 0.31, 0.3] : name === 'ground' ? [0.21, 0.205, 0.19] : [0.57, 0.55, 0.51]
    return {
      name: ['roof', 'ground'].includes(name) ? name : 'wall',
      doubleSided: true,
      pbrMetallicRoughness: { baseColorFactor: [...color, 1], metallicFactor: 0, roughnessFactor: 0.86 },
    }
  })
  j.accessors = accessors
  j.bufferViews = views
  j.buffers = [{ byteLength: size }]
  const meta = JSON.stringify(j),
    json = Buffer.from(meta.padEnd(Math.ceil(meta.length / 4) * 4))
  writeFileSync(
    resolve(dest, name),
    Buffer.concat([
      file.subarray(0, 8),
      word(28 + size + json.length),
      word(json.length),
      Buffer.from('JSON'),
      json,
      word(size),
      Buffer.from('BIN\0'),
      ...parts,
    ]),
  )
}
