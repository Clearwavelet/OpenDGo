import * as T from 'three'

type Frame = (m: number) => {
  at: (x: number, y: number) => T.Vector3
  right: T.Vector3
  forward: T.Vector3
}
type StreetData = {
  roads: [number, number[][]][]
  cars: number[][]
  poles: number[][]
  wires: [number[], number[]][]
  plants: number[][]
}
type Spec = {
  chunk: number
  ids: number[]
  url: string
  foliage: T.Texture
  frame: Frame
  waiting?: number[][]
  lines?: number[][]
  verges?: number[][]
}
const up = new T.Vector3(0, 1, 0)
const steel = 0x636766,
  concrete = 0xa19e94,
  rubber = 0x202224
const v = (a: number[]) => new T.Vector3().fromArray(a)
const paint = [
  0xe9ece9, 0xd7d7d1, 0xf2f0e5, 0x404952, 0x1a2531, 0x9ca7b2, 0x727b7d, 0x536779, 0x8f3936, 0xc4cdd0,
]

// Each batch shares geometry and material across a whole section.
export function streets(scene: T.Scene, spec: Spec) {
  const box = new T.BoxGeometry()
  const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 12)
  const cone = new T.CylinderGeometry(0.34, 0.5, 1, 12)
  const tyre = new T.CylinderGeometry(0.5, 0.5, 1, 20).rotateZ(Math.PI / 2)
  const standard = new T.MeshStandardMaterial({ roughness: 0.83 })
  const enamel = new T.MeshStandardMaterial({ roughness: 0.28, metalness: 0.4 })
  const pixels = new Uint8Array(128 * 128 * 4)
  const shade = new Uint8Array(pixels.length)
  let seed = 87
  for (let k = 0; k < 128 * 128; k++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const t = 181 + (seed >>> 26)
    pixels.set([t, t, t, 255], k * 4)
    const d = Math.pow(((k % 128) - 63.5) / 64, 4) + Math.pow(((k >> 7) - 63.5) / 64, 4)
    shade[k * 4 + 3] = Math.round(176 * Math.max(0, 1 - d) ** 2)
  }
  const grain = new T.DataTexture(pixels, 128, 128)
  grain.wrapS = grain.wrapT = T.RepeatWrapping
  grain.generateMipmaps = true
  grain.minFilter = T.LinearMipmapLinearFilter
  grain.magFilter = T.LinearFilter
  grain.needsUpdate = true
  const mask = new T.DataTexture(shade, 128, 128)
  mask.magFilter = T.LinearFilter
  mask.needsUpdate = true
  const contact = new T.MeshBasicMaterial({
    map: mask,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  })
  const road = new T.MeshStandardMaterial({
    vertexColors: true,
    map: grain,
    roughness: 0.96,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  })
  const leaf = new T.MeshLambertMaterial({
    map: spec.foliage,
    alphaTest: 0.37,
    side: T.DoubleSide,
    alphaToCoverage: true,
  })
  const foliage = [0, 1, 2].map((i) => {
    const g = new T.PlaneGeometry(1, 1, 2, 2),
      uv = g.attributes.uv
    for (let k = 0; k < uv.count; k++)
      uv.setXY(
        k,
        ((i % 2) + 0.006 + 0.986 * uv.getX(k)) * 0.5,
        (1 - (i >> 1) + 0.006 + 0.986 * uv.getY(k)) * 0.5,
      )
    return g
  })
  const shapes = [
    box,
    cylinder,
    cone,
    tyre,
    box,
    ...foliage,
    new T.PlaneGeometry().rotateX(-Math.PI / 2),
  ]
  function build(data: StreetData) {
    const group = new T.Group()
    const batches = shapes.map(() => [] as [T.Matrix4, number][])
    const put = (
      kind: number,
      col: number,
      p: T.Vector3,
      w: number,
      h: number,
      d: number,
      q = new T.Quaternion(),
    ) => {
      batches[kind].push([new T.Matrix4().compose(p, q, new T.Vector3(w, h, d)), col])
    }
    const beam = (color: number, a: T.Vector3, b: T.Vector3, w: number, h = w) => {
      const axis = b.clone().sub(a)
      put(
        0,
        color,
        a.clone().lerp(b, 0.5),
        w,
        h,
        axis.length() + 0.006,
        new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), axis.normalize()),
      )
    }
    const verts: number[] = [],
      colors: number[] = [],
      indices: number[] = []
    function strip(rows: number[][], lo: number, hi: number, y: number, c: number, dash = false) {
      const color = new T.Color(c)
      let n = 0
      for (const row of rows) {
        const a = v(row),
          b = v(row.slice(3))
        for (const t of [lo, hi]) {
          const p = a.clone().lerp(b, t)
          p.y = T.MathUtils.lerp(row[6], t < 0.5 ? a.y : b.y, Math.abs(t - 0.5) * 2) + y
          verts.push(p.x, p.y, p.z)
          colors.push(color.r, color.g, color.b)
        }
        const i = verts.length / 3 - 2
        if (n && (!dash || n % 4 < 2)) indices.push(i - 2, i - 1, i, i, i - 1, i + 1)
        n++
      }
    }
    for (const [w, rows] of data.roads) {
      const color = w > 6 ? 0x494e52 : w > 3.5 ? 0x5b5c5b : 0x686764
      strip(rows, 0, 0.5, 0, color)
      strip(rows, 0.5, 1, 0, color)
      for (const sign of [-1, 1]) {
        const t = (a: number) => (sign === -1 ? a / w : 1 - a / w)
        strip(rows, t(0), t(0.18), 0.014, 0x898982)
        if (w >= 4) strip(rows, t(0.34), t(0.45), 0.027, 0xe0dfd0)
        if (w > 5.4) {
          for (let j = 1; j < rows.length; j++) {
            const offset = sign === -1 ? 0 : 3
            const a = v(rows[j - 1].slice(offset)),
              b = v(rows[j].slice(offset))
            a.y += 0.055
            b.y += 0.055
            beam(0xa49e92, a, b, 0.17, 0.14)
          }
        }
      }
      if (w >= 6.1)
        strip(rows, 0.5 - 0.06 / w, 0.5 + 0.06 / w, 0.032, w > 9 ? 0xd99035 : 0xe6deca, w <= 9)
    }
    if (verts.length) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      const uv = []
      for (let i = 0; i < verts.length; i += 3) uv.push(verts[i] / 5, verts[i + 2] / 5)
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      g.setIndex(indices)
      g.computeVertexNormals()
      const mesh = new T.Mesh(g, road)
      mesh.receiveShadow = true
      group.add(mesh)
    }
    for (const car of data.cars) {
      const [, , , yaw, slope, model, color] = car
      const origin = v(car),
        body = paint[color]
      const q = new T.Quaternion().setFromEuler(new T.Euler(-Math.atan(slope), yaw, 0, 'YXZ'))
      const local = (x: number, y: number, z: number) =>
        new T.Vector3(x, y, z).applyQuaternion(q).add(origin)
      const part = (
        c: number,
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        l: number,
        tilt = 0,
        kind = 4,
      ) => {
        put(
          kind,
          c,
          local(x, y, z),
          w,
          h,
          l,
          q.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), tilt)),
        )
      }
      const van = model === 0,
        sedan = model === 1
      const width = van ? 1.48 : 1.73,
        L = van ? 3.38 : sedan ? 4.54 : 4.02,
        H = van ? 1.87 : sedan ? 1.46 : 1.65
      const front = L * 0.5,
        roofFront = van ? 0.94 : sedan ? 0.38 : 0.47,
        back = van ? -1.51 : sedan ? -1.3 : -1.64
      const top = H - 0.09,
        wind = van ? 0.37 : 0.64,
        glass = 0x263843
      put(8, 0xffffff, local(0, 0.008, 0), width * 1.61, 1, L * 1.32, q)
      part(0x282b2c, 0, 0.34, 0, width * 0.92, 0.2, L - 0.18, 0, 0)
      part(body, 0, 0.645, 0, width, 0.57, L - 0.08)
      part(
        body,
        0,
        0.91,
        (roofFront + wind + front) * 0.5,
        width - 0.09,
        0.11,
        front - roofFront - wind,
        -0.075,
      )
      part(
        glass,
        0,
        (0.91 + top) / 2,
        (back + roofFront) / 2,
        width - 0.16,
        top - 0.91,
        roofFront - back,
      )
      part(body, 0, H - 0.048, (back + roofFront) / 2, width - 0.19, 0.098, roofFront - back + 0.06)
      const rise = top - 0.91
      for (const side of [-1, 1]) {
        const run = side === 1 ? wind : sedan ? -0.6 : -0.12
        const dz = side === 1 ? roofFront : back
        const angle = -Math.atan2(run, rise)
        part(
          glass,
          0,
          0.91 + rise * 0.5,
          dz + run / 2,
          width - 0.16,
          Math.hypot(run, rise),
          0.045,
          angle,
        )
        for (const s of [-1, 1])
          part(
            body,
            s * (width / 2 - 0.068),
            0.91 + rise * 0.5,
            dz + run / 2,
            0.058,
            Math.hypot(run, rise),
            0.075,
            angle,
          )
        const x = side * (width / 2 - 0.055)
        part(body, x, 1.02 + rise * 0.32, (back + roofFront) / 2, 0.055, rise + 0.04, 0.085)
        part(rubber, x, 0.92, (back + roofFront) / 2, 0.06, 0.047, roofFront - back)
        part(body, side * (width / 2 + 0.065), 1.04, roofFront + 0.12, 0.18, 0.116, 0.125)
        for (const z of [-0.66, 0.35]) {
          part(0xa4a49c, (side * width) / 2, 0.8, z, 0.04, 0.04, 0.18)
          part(0x444744, (side * width) / 2, 0.645, z - 0.16, 0.012, 0.51, 0.014, 0, 0)
        }
        for (const z of [-L * 0.32, L * 0.32]) {
          part(rubber, side * (width / 2 - 0.065), 0.299, z, 0.19, 0.592, 0.592, 0, 3)
          part(0xa9abad, side * (width / 2 + 0.034), 0.299, z, 0.018, 0.338, 0.338, 0, 3)
          part(steel, side * (width / 2 + 0.046), 0.299, z, 0.018, 0.143, 0.143, 0, 3)
        }
        part(0x343b42, side * width * 0.34, 0.776, front - 0.016, 0.415, 0.172, 0.06)
        part(0xdee4e3, side * width * 0.34, 0.776, front + 0.01, 0.354, 0.112, 0.042)
        part(0xe89132, side * width * 0.45, 0.776, front + 0.022, 0.058, 0.112, 0.029)
        part(0x41454a, side * 0.28, 1.01, roofFront + wind * 0.91 + 0.035, 0.43, 0.02, 0.025)
        part(rubber, side * 0.28, 0.446, front + 0.04, 0.23, 0.083, 0.021, 0, 0)
        part(0x972322, side * width * 0.36, 0.753, -front + 0.025, 0.257, 0.24, 0.056)
        part(rubber, 0, 0.41, front * side, width - 0.09, 0.112, 0.073, 0, 0)
        part(van ? 0xe7b82e : 0xe7e6d9, 0, 0.581, front * side, 0.334, 0.166, 0.024)
      }
      for (let i = 0; i < 3; i++)
        part(steel, 0, 0.68 + 0.051 * i, front + 0.002, width * 0.45, 0.013, 0.014)
      part(rubber, 0, 0.735, front - 0.028, width * 0.48, 0.14, 0.03, 0, 0)
    }
    function tip(p: number[], x: number, y: number) {
      return v(p).add(new T.Vector3(Math.cos(p[3]) * x, y, -Math.sin(p[3]) * x))
    }
    for (const p of data.poles) {
      const q = new T.Quaternion().setFromAxisAngle(up, p[3])
      const pole = (kind: number, col: number, x: number, y: number, w: number, h: number, d = w) =>
        put(kind, col, tip(p, x, y), w, h, d, q)
      if (p[4] === 3) {
        pole(2, steel, 0, 2.85, 0.158, 6)
        pole(1, steel, 0, 0.51, 0.243, 1.13)
        beam(steel, tip(p, 0, 5.6), tip(p, p[5] * 1.14, 5.97), 0.083)
        pole(0, 0xcacbc9, p[5] * 1.27, 5.97, 0.71, 0.12, 0.22)
        pole(0, 0xf3f2dd, p[5] * 1.27, 5.9, 0.55, 0.05, 0.18)
        continue
      }
      pole(2, concrete, 0, 5.28, 0.365, 11.62)
      for (const y of [1.12, 1.88, 5.66, 6.42, 8.9, 10.34])
        pole(1, steel, 0, y, y < 3 ? 0.37 : 0.324, 0.081)
      for (const y of [6.44, 10.36]) pole(0, steel, 0, y, 1.89, 0.103, 0.115)
      for (const x of [-0.77, 0, 0.77]) {
        pole(1, 0xcbd0c5, x, 10.55, 0.104, 0.27)
        pole(1, 0xacaea1, x, 10.6, 0.178, 0.045)
      }
      pole(0, 0x626461, 0.16, 3.24, 0.069, 6.45, 0.059)
      pole(0, 0x26393f, 0, 2.74, 0.214, 0.42, 0.36)
      if (p[4] === 1) {
        pole(0, steel, 0, 8.04, 1.58, 0.14, 0.23)
        for (const x of [-0.48, 0.48]) {
          pole(1, 0x797f7c, x, 8.51, 0.56, 0.86)
          pole(1, 0x555c5a, x, 8.94, 0.6, 0.076)
          pole(1, 0xc8c8b2, x, 9.13, 0.113, 0.31)
          beam(rubber, tip(p, x, 9.23), tip(p, x * 1.6, 10.63), 0.037)
        }
      } else if (p[4] === 2) {
        beam(steel, tip(p, 0, 5.55), tip(p, p[5] * 1.25, 6.07), 0.094)
        pole(0, 0xe4e5d9, p[5] * 1.31, 6.05, 0.72, 0.115, 0.25)
      }
      for (let j = 0; j < 6; j++) pole(1, j % 2 ? 0x2a2b2a : 0xe6a935, 0, 0.95 + j * 0.135, 0.374, 0.133)
    }
    for (const [a, b] of data.wires) {
      const sag = Math.min(0.89, v(a).distanceTo(v(b)) * 0.021)
      for (const [x, y, r] of [
        [-0.77, 10.7, 0.025],
        [0, 10.7, 0.025],
        [0.77, 10.7, 0.025],
        [0.54, 6.53, 0.054],
        [-0.5, 6.32, 0.038],
      ]) {
        const start = tip(a, x, y),
          end = tip(b, Math.cos(a[3] - b[3]) < 0 ? -x : x, y)
        let prev = start
        for (let j = 1; j <= 6; j++) {
          const t = j / 6,
            p = start.clone().lerp(end, t)
          p.y -= 4 * t * (1 - t) * sag
          beam(0x222426, prev, p, r)
          prev = p
        }
      }
    }
    for (const p of data.plants) {
      const h = p[3],
        base = v(p),
        bush = h < 2.6
      if (!bush)
        put(2, 0x625543, base.clone().addScaledVector(up, h * 0.29), h * 0.054, h * 0.7, h * 0.054)
      for (let k = 0; k < 20; k++) {
        const a = k * 2.4 + p[0],
          r = h * (0.11 + 0.12 * Math.sin(k * 5) ** 2)
        const pos = base
          .clone()
          .add(new T.Vector3(r * Math.cos(a), h * ((bush ? 0.22 : 0.48) + k * 0.019), r * Math.sin(a)))
        const q = new T.Quaternion().setFromEuler(
          new T.Euler((k % 5) * 0.27, a, Math.sin(k) * 0.24, 'YXZ'),
        )
        put(5 + (k % 3), [0x889e70, 0xa8b190, 0xe1d9b2, 0xcdd4bb][k % 4], pos, h * 0.61, h * 0.52, 1, q)
      }
    }
    batches.forEach((batch, i) => {
      if (!batch.length) return
      const mesh = new T.InstancedMesh(
        shapes[i],
        i === 8 ? contact : i === 4 ? enamel : i >= 5 ? leaf : standard,
        batch.length,
      )
      batch.forEach(([matrix, color], n) => {
        mesh.setMatrixAt(n, matrix)
        mesh.setColorAt(n, new T.Color(color))
      })
      mesh.receiveShadow = true
      mesh.castShadow = i !== 0 && i !== 8
      group.add(mesh)
    })
    return group
  }
  // Local observations are in track coordinates. Keep a span with its trailing pole.
  function dress(data: StreetData, id: number) {
    const here = (m: number) => Math.floor(m / spec.chunk) === id
    for (const [m, x, model, color, lane, y] of spec.waiting ?? []) {
      if (!here(m)) continue
      const f = spec.frame(m),
        side = Math.sign(x)
      const p = f.at(x, y).addScaledVector(f.forward, -side * lane)
      data.cars.push([...p.toArray(), Math.atan2(-side * f.right.x, -side * f.right.z), 0, model, color])
    }
    for (const [a, b, x, step, y] of spec.lines ?? []) {
      let prev: number[] | undefined
      for (let m = a, i = 0; m <= b; m += step, i++) {
        const f = spec.frame(m)
        const row = [
          ...f.at(x, y).toArray(),
          Math.atan2(f.forward.x, f.forward.z),
          i % 4 === 1 ? 1 : 0,
          -Math.sign(x),
        ]
        if (here(m)) {
          data.poles.push(row)
          if (prev) data.wires.push([prev, row])
        }
        prev = row
      }
    }
    for (const [a, b, x, h, step, y] of spec.verges ?? []) {
      for (let m = a; m <= b; m += step) {
        if (!here(m)) continue
        const p = spec.frame(m).at(x + 0.22 * Math.sin(m), y)
        data.plants.push([...p.toArray(), h * (1 + 0.19 * Math.sin(m * 1.8))])
      }
    }
  }
  const active = new Map<number, T.Group>(),
    pending = new Set<number>(),
    ids = new Set(spec.ids)
  let current = NaN
  async function load(id: number) {
    pending.add(id)
    try {
      const res = await fetch(new URL(id + '.json', spec.url))
      if (!res.ok) throw Error(res.url + ' ' + res.status)
      const data: StreetData = await res.json()
      if (Math.abs(current - id) > 2) return
      dress(data, id)
      const group = build(data)
      active.set(id, group)
      scene.add(group)
    } catch (err) {
      console.error('Street section', id, err)
    } finally {
      pending.delete(id)
    }
  }
  return (s: number) => {
    const id = Math.floor(s / spec.chunk)
    if (current === id) return
    current = id
    for (const [k, group] of active) {
      if (Math.abs(k - id) <= 2) continue
      scene.remove(group)
      group.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.dispose()
        else if (o instanceof T.Mesh) o.geometry.dispose()
      })
      active.delete(k)
    }
    for (const offset of [0, 1, -1, 2, -2]) {
      const k = id + offset
      if (ids.has(k) && !pending.has(k) && !active.has(k)) void load(k)
    }
  }
}

// Approach to an existing level crossing. Dimensions are in the track frame.
export function crossingApproach(
  box: (
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    material?: string,
  ) => void,
  start: number,
  end: number,
  side: number,
  level: number,
  halfWidth: number,
) {
  const length = Math.abs(end - start),
    x = (start + end) / 2
  // Retaining faces, pedestrian strip and tubular guard rail.
  for (const s of [-1, 1]) {
    const z = s * (halfWidth - 0.08)
    box(0x999891, x, level - 1.59, z, length, 3.2, 0.16, 'concrete')
    box(0xe2e0d4, x, level + 0.017, s * (halfWidth - 0.95), length, 0.018, 0.11)
    box(0xb2afa6, x, level + 0.048, z, length, 0.13, 0.21, 'concrete')
    const count = Math.ceil(length / 2)
    for (let i = 0; i <= count; i++)
      box(0x747775, start + ((end - start) * i) / count, level + 0.52, z, 0.078, 1.04, 0.078, 'post')
    for (const h of [0.6, 1.03]) box(0x999a94, x, level + h, z, length, 0.061, 0.061, 'alloy')
  }
  box(0x346f61, x, level + 0.009, -side * (halfWidth - 0.56), length, 0.014, 0.68)
  box(0xe5e3d6, start + side * 1.45, level + 0.016, -side * 1.24, 0.29, 0.022, 2.48)
  box(0x333538, start + side * 0.8, level + 0.019, side * (halfWidth - 0.43), 0.62, 0.018, 0.37)
  for (let i = -3; i <= 3; i++)
    box(
      0x828383,
      start + side * 0.8 + i * 0.077,
      level + 0.031,
      side * (halfWidth - 0.43),
      0.038,
      0.011,
      0.34,
    )
}
