import * as T from 'three'

// One shared tuft and one leafy sprig. Vertex tint darkens the lower leaves.
function plant(shrub: boolean) {
  const p: number[] = [],
    c: number[] = [],
    idx: number[] = []
  for (let i = 0; i < (shrub ? 16 : 18); i++) {
    const angle = i * 2.39996,
      r = Math.sqrt((i + 0.5) / 18)
    const put = (d: number, y: number, w: number, t: number) => {
      p.push(d * Math.sin(angle) + w * Math.cos(angle), y, d * Math.cos(angle) - w * Math.sin(angle))
      c.push(t, t * (0.91 + 0.08 * r), t * 0.75)
    }
    const j = p.length / 3
    if (shrub) {
      const h = 0.15 + (i % 6) * 0.135,
        d = 0.11 + 0.28 * r
      put(0, 0, -0.012, 0.2)
      put(0, 0, 0.012, 0.2)
      put(d, h, 0, 0.55)
      put(d * 0.79, h * 0.92, 0, 0.38)
      put(d + 0.09, h + 0.09, -0.072, 0.66)
      put(d + 0.082, h + 0.055, 0, 0.81)
      put(d + 0.09, h + 0.09, 0.072, 0.72)
      put(d + 0.22, h + 0.11, 0, 0.98)
      idx.push(
        j,
        j + 1,
        j + 2,
        j + 3,
        j + 4,
        j + 5,
        j + 3,
        j + 5,
        j + 6,
        j + 4,
        j + 7,
        j + 5,
        j + 5,
        j + 7,
        j + 6,
      )
    } else {
      const h = (1 - 0.45 * r) * (0.77 + 0.23 * Math.sin(17 * i)),
        w = 0.019 + 0.015 * r
      put(0.21 * r, 0, -w, 0.18)
      put(0.21 * r, 0, w, 0.18)
      put(0.36 * r, 0.61 * h, -w * 0.68, 0.66)
      put(0.36 * r, 0.61 * h, w * 0.68, 0.66)
      put(0.64 * r, h, 0, 1)
      idx.push(j, j + 1, j + 2, j + 2, j + 1, j + 3, j + 2, j + 3, j + 4)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(c, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}
const shapes = [plant(false), plant(true)]
const material = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
material.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace(
    '#include <begin_vertex>',
    `#include <begin_vertex>
    float dist=length((modelViewMatrix * instanceMatrix[3]).xyz);
    transformed*=1.-smoothstep(25.,49.,dist);`,
  )
}

export function understory(at: (m: number, x: number, y: number) => T.Vector3) {
  const patches = new Map<number, T.InstancedMesh[]>()
  const up = new T.Vector3(0, 1, 0)
  const patch = (group: T.Group, start: number) => {
    let state = start + 781
    const random = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
    const bins = new Map<number, [T.Matrix4, T.Color][]>()
    const scatter = (m: number, x: number, base: number, shrub = false, place = at) => {
      const key = Math.floor(m / 30) * 2 + Number(shrub)
      const list = bins.get(key) ?? []
      bins.set(key, list)
      const count = shrub ? 4 : 6
      for (let i = 0; i < count; i++) {
        const h = (shrub ? 0.38 : 0.17) * (1 + random() * 1.35)
        const size = shrub ? h * 0.72 : 0.22 + random() * 0.21
        const point = place(
          m + (random() - 0.5) * (shrub ? 0.8 : 1.46),
          x + (random() - 0.5) * 0.31,
          base - 0.025,
        )
        const mat = new T.Matrix4().compose(
          point,
          new T.Quaternion().setFromAxisAngle(up, random() * 6.28),
          new T.Vector3(size, h, size),
        )
        const color = new T.Color(shrub ? 0x55733d : 0x78904a).lerp(
          new T.Color(shrub ? 0xaac463 : 0xd5bf71),
          random() ** 2,
        )
        list.push([mat, color])
      }
    }
    const flush = () => {
      for (const [key, list] of bins) {
        const mesh = new T.InstancedMesh(shapes[key % 2], material, list.length)
        list.forEach(([mat, color], i) => {
          mesh.setMatrixAt(i, mat)
          mesh.setColorAt(i, color)
        })
        mesh.receiveShadow = true
        mesh.visible = false
        group.add(mesh)
        const id = Math.floor(key / 2)
        if (!patches.has(id)) patches.set(id, [])
        patches.get(id)!.push(mesh)
      }
    }
    return { scatter, flush }
  }
  let last = -100
  function update(m: number) {
    const id = Math.floor(m / 30)
    if (id === last) return
    for (let k = last - 2; k <= last + 2; k++) for (const obj of patches.get(k) ?? []) obj.visible = false
    for (let k = id - 2; k <= id + 2; k++) for (const obj of patches.get(k) ?? []) obj.visible = true
    last = id
  }
  return { patch, update }
}

// Baked tile points use world XZ and the local triangle's two height derivatives.
export function plantTiles(scene: T.Scene, rows: number[][] = []) {
  const group = new T.Group()
  group.name = 'Tile understory'
  const plants = understory((z, x, y) => new T.Vector3(x, y, z))
  const patch = plants.patch(group, 0)
  for (const [m, x, y, z, shrub, sx, sz] of rows) {
    patch.scatter(m, 0, y, !!shrub, (along, dx, base) => {
      const dz = along - m
      return new T.Vector3(x + dx, base + sx * dx + sz * dz, z + dz)
    })
  }
  patch.flush()
  scene.add(group)
  return plants.update
}
