import { gate, reverseMarker, type Operation } from './Crossing'
import { sectionQueue } from './SectionQueue'
import { platformMaterials } from './Platform'
import { trafficBatch, type Placement, type Fleet } from './Traffic'
// Single-track corridor compiled by build_local.py. Distances increase in driving order.
import * as T from 'three'
import { WindowBatch, windowKeys, windowTypes } from './Windows'
import { facadeMaterial, finishes } from './Facade'
import { understory } from './Understory'
import { pavement, ribbon, terrain, groundLayers, trackBed } from './StreetMaterials'
type Stop = { reverseM?: number; dwell?: number; code: string; name: string; m: number; signalOnly?: boolean }
type Pose = {
  center: T.Vector3
  forward: T.Vector3
  right: T.Vector3
  at: (x: number, y: number) => T.Vector3
}
type Span = [number, number]
type House = [number, number, number, number[], boolean]
type Context = {
  fleet: Fleet
  car?: (destination: string, index: number) => T.Group
  frame: (m: number) => Pose
  length: number
  manifest: { stations: Stop[] }
  data: {
    groundDetail?: number
    land?: [number, number, string][]
    gauge: number
    platforms: Record<string, [number, number, number, string]>
    branches: [number, number, number, string][]
    spans: Record<string, Span[]>
    crossings: number[]
    homes: House[]
    walls?: string
    windows?: string
    island?: [number, number, number, number]
    streetDetails?: {
      frontages: Record<number, [number, number, string, string]>
      fixtures?: [number, number, string][]
      profiles?: Record<number, [string, string]>
      surfaces?: [number, number, string, [number, number, number][]][]
      roadExits?: [number, number, number][]
      junctions: number[]
      warnings: [number, number, string][]
      cars: [number, number][]
    }
  }
}
let base: string
export function setAssetBase(url: string) {
  base = url
}
const leafMat = new T.MeshLambertMaterial({ side: T.DoubleSide, alphaTest: 0.35, alphaToCoverage: true })
const stone = new T.MeshStandardMaterial()
const ballast = new T.MeshStandardMaterial()
const up = new T.Vector3(0, 1, 0)
const white = 0xe9e6d9,
  iron = 0x565e61,
  green = 0x17654e,
  yellow = 0xf7b42c,
  dark = 0x303437
const unit = new T.BoxGeometry(),
  leaves = new T.PlaneGeometry(1, 1)
const matte = new T.MeshStandardMaterial({ roughness: 0.86 }),
  steel = new T.MeshStandardMaterial({ metalness: 0.38, roughness: 0.34 })
type Item = [T.Matrix4, number]
const coastRoad = pavement()
coastRoad.vertexColors = false
for (const tex of [coastRoad.map, coastRoad.normalMap, coastRoad.roughnessMap]) tex!.repeat.set(3, 0.5)
const platform = platformMaterials()
class Batch {
  items: Item[][] = Array.from({ length: 6 + platform.length }, () => [])
  add(center: T.Vector3, size: T.Vector3, rotation: T.Quaternion, c: number, k = 0) {
    this.items[k].push([new T.Matrix4().compose(center, rotation, size), c])
  }
  beam(a: T.Vector3, b: T.Vector3, w: number, h: number, c: number, k = 0) {
    const span = b.clone().sub(a)
    const len = span.length()
    if (len < 0.001) return
    const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(b, a, up))
    this.add(a.clone().lerp(b, 0.5), new T.Vector3(w, h, len + 0.012), q, c, k)
  }
  flush(group: T.Group, bed: T.Material) {
    this.items.forEach((list, k) => {
      if (!list.length) return
      const mesh = new T.InstancedMesh(
        k === 2 ? leaves : unit,
        [matte, steel, leafMat, stone, bed, coastRoad, ...platform][k],
        list.length,
      )
      list.forEach(([mat, col], i) => {
        mesh.setMatrixAt(i, mat)
        mesh.setColorAt(i, new T.Color(col))
      })
      mesh.receiveShadow = mesh.castShadow = true
      group.add(mesh)
    })
  }
}
function sign(group: T.Group, s: Stop, p: Pose, side: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 160
  const c = canvas.getContext('2d')!
  c.fillStyle = '#fdfaf2'
  c.fillRect(0, 0, 640, 160)
  c.fillStyle = '#114e40'
  c.fillRect(0, 110, 640, 50)
  c.font = 'bold 66px sans-serif'
  c.textAlign = 'center'
  c.fillText(s.name, 320, 80)
  c.fillStyle = 'white'
  c.font = 'bold 33px sans-serif'
  c.fillText(s.code, 320, 147)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  const panel = new T.Mesh(new T.PlaneGeometry(2.45, 0.62), new T.MeshBasicMaterial({ map: texture }))
  panel.position.copy(p.at(side * 3, 3.31))
  panel.lookAt(
    panel.position
      .clone()
      .sub(p.forward)
      .addScaledVector(p.right, -side * 0.3),
  )
  group.add(panel)
}
export function mount(scene: T.Scene, { frame, length, manifest, data, car, fleet }: Context) {
  const textures = new T.TextureLoader()
  function texture(file: string) {
    const tex = textures.load(new URL('nature/' + file, base).href)
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 4
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    return tex
  }
  const uv = leaves.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.005 + uv.getX(i) * 0.49, 0.505 + uv.getY(i) * 0.49)
  leafMat.map = texture('foliage.webp')
  stone.map = texture('concrete_wall_004.jpg')
  const bed = data.groundDetail === 1 ? trackBed(texture) : ballast
  if (bed === ballast) ballast.map = texture('rocky_gravel.jpg')
  const sky = texture('sky.jpg')
  sky.mapping = T.EquirectangularReflectionMapping
  scene.environment = sky
  scene.environmentIntensity = 0.27
  const { stations } = manifest,
    { branches, spans, platforms, homes, crossings } = data
  const has = (key: string, d: number) => spans[key]?.some(([l, r]) => l <= d && d <= r)
  const offset = (m: number, x: number, y: number) => {
    const s = T.MathUtils.clamp(m, 0, length),
      p = frame(s)
    return p.at(x, y).addScaledVector(p.forward, m - s)
  }
  const width = 180,
    cache = new Map<number, T.Group>()
  const detail = data.streetDetails
  const styles = new Map(homes.map((home, i) => [home, detail?.profiles?.[i]]))
  const asphalt = detail?.surfaces?.length ? pavement() : null
  const plants = understory(offset)
  const surface = data.groundDetail === 1 ? groundLayers(texture) : data.land ? pavement() : null
  if (surface && typeof surface !== 'function') {
    surface.normalMap!.channel = 1
    surface.roughnessMap!.channel = 1
  }
  const fronts = new Map(homes.map((home, i) => [home, detail?.frontages[i]]))
  const walls = data.walls?.length === homes.length ? data.walls : undefined
  const exterior = facadeMaterial(walls ? texture('walls.png') : undefined)
  const finishByHome = new Map(homes.map((home, i) => [home, walls?.[i]?.toLowerCase()]))
  const windowLabels = new Map(homes.map((home, i) => [home, data.windows?.slice(2 * i, 2 * i + 2)]))
  const stacks = new Map<number, House[]>()
  for (const home of homes) {
    const key = Math.floor(home[0] / width)
    if (!stacks.has(key)) stacks.set(key, [])
    stacks.get(key)!.push(home)
  }
  function* section(key: number) {
    let seed = key + 121
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const start = key * width,
      end = Math.min(length, start + width)
    const group = new T.Group(),
      q = new Batch()
    const wild = data.groundDetail === 1 ? plants.patch(group, start) : null
    const box = (m: number, x: number, y: number, w: number, h: number, l: number, c: number, k = 0) => {
      const p = frame(m)
      q.add(
        offset(m, x, y),
        new T.Vector3(w, h, l),
        new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(p.forward, new T.Vector3(), up)),
        c,
        k,
      )
    }
    const run = (m: number, x: number, y: number, w: number, h: number, l: number, c: number, k = 0) =>
      q.beam(offset(m, x, y), offset(m + l, x, y), w, h, c, k)
    const cross = (m: number, a: number, b: number, y: number, h: number, l: number, c: number) =>
      box(m, (a + b) / 2, y, Math.abs(a - b), h, l, c)
    const post = (m: number, x: number, h: number, w: number, c: number) => {
      const deck = has('elevated', m) || has('bridge', m)
      const foot = deck ? -0.48 : -0.85
      q.beam(offset(m, x, foot), offset(m, x, h), w, w, c)
      if (deck && Math.abs(x) > 2.48)
        cross(m, Math.sign(x) * 2.25, x + Math.sign(x) * 0.32, -0.57, 0.48, 0.75, 0x8a8c89)
      if (h >= 5 && c !== 0x67513a) box(m, x, foot + 0.42, w + 0.19, 0.85, w + 0.19, 0x93928c)
    }
    const cars: Placement[] = []
    function vehicle(m: number, x: number, y: number, dir: number, variant: number) {
      const p = offset(m, x, y)
      const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(offset(m + dir, x, y), p, up))
      cars.push([p, q, variant])
      box(m, x, y + 0.008, 1.6, 0.012, 3.65, 0x363638)
    }
    const clutter = (m: number, x: number, size = 1.6 + rand() * 2.2) => {
      post(m, x, size * 1.6, 0.23, 0x67513a)
      for (let i = 0; i < 12; i++) {
        q.add(
          offset(m + rand() * 2 - 1, x + rand() * 1.8 - 0.9, size * (0.7 + rand())),
          new T.Vector3(size * 1.55, size * 1.7, 1),
          new T.Quaternion().setFromEuler(new T.Euler(rand() * 0.6 - 0.3, rand() * 6, 0.3 - rand() * 0.6)),
          [0xf2f8c0, 0xb4d893, 0xd1e99e, 0x98bb89][i % 4],
          2,
        )
      }
    }
    // Low foliage uses crossed alpha-tested cards from the route's tree atlas.
    function bush(m: number, x: number, h: number) {
      for (let i = 0; i < 3; i++) {
        const angle = i * 2.4
        q.add(
          offset(
            m + Math.cos(angle) * h * 0.24,
            x + Math.sin(angle) * h * 0.22,
            -0.57 + h * (0.38 + rand() * 0.16),
          ),
          new T.Vector3(h * (1.12 + rand() * 0.32), h, 1),
          new T.Quaternion().setFromEuler(new T.Euler(0.13 - rand() * 0.26, angle, 0.24 - rand() * 0.48)),
          [0xb4cc83, 0xb0cf9b, 0x749057, 0xc0d787, 0x9cb880][i],
          2,
        )
      }
    }
    function garden(m: number, x: number, kind: string) {
      const side = Math.sign(x)
      if (kind === 'verge') {
        wild?.scatter(m, x, -0.35, true)
        wild?.scatter(m - 0.49, x, -0.35)
        wild?.scatter(m + 0.52, x, -0.35)
      } else if (kind === 'shrub' || kind === 'hedge' || kind === 'sapling') {
        wild?.scatter(m, x - side * 0.34, -0.55, true)
        wild?.scatter(m, x - side * 0.45, -0.55)
      }
      if (kind === 'verge') {
        const tall = rand() > 0.39
        const h = tall ? 1.4 + rand() * 0.69 : 0.48 + rand() * 0.52
        const rim = rand() < 0.5 ? 0x948a7f : 0xa7a397
        box(m, x, -0.475, 0.84, 0.18, 2.86, rim, 3)
        box(m, x, -0.376, 0.72, 0.05, 2.74, 0x42392b)
        for (let j = -2; j <= 2; j++) bush(m + j * 0.51, x, h * (0.77 + rand() * 0.29))
        return
      }
      if (kind === 'sapling') {
        clutter(m, x, 1.28 + rand() * 0.83)
        bush(m - 0.54, x - side * 0.5, 0.86)
        bush(m + 0.51, x, 0.61)
        return
      }
      if (kind === 'shrub') {
        bush(m, x, 0.58 + rand() * 0.54)
        return
      }
      const fence = kind === 'fence'
      const edge = x - side * 0.51
      const stoneColor = rand() < 0.5 ? 0xa39d92 : 0x827f78
      box(m, edge, fence ? -0.27 : -0.46, 0.16, fence ? 0.62 : 0.22, 2.7, stoneColor, 3)
      if (fence) {
        box(m, edge, 0.05, 0.21, 0.075, 2.73, 0xbcbab0)
        for (const y of [0.16, 0.7]) box(m, edge, y, 0.05, 0.048, 2.66, iron, 1)
        for (let i = -7; i <= 7; i++) box(m + i * 0.185, edge, 0.39, 0.034, 0.65, 0.034, iron, 1)
      }
      const height = fence ? 1.32 : 0.74 + rand() * 0.52
      for (let j = -1; j <= 1; j++) bush(m + j * 0.79, x, height * (0.85 + rand() * 0.23))
    }
    function board(
      m: number,
      x: number,
      y: number,
      text: string,
      w: number,
      h: number,
      bg: number,
      ink: string,
    ) {
      const c = document.createElement('canvas')
      c.width = 512
      c.height = 128
      const ctx = c.getContext('2d')!
      ctx.fillStyle = '#' + bg.toString(16).padStart(6, '0')
      ctx.fillRect(0, 0, 512, 128)
      ctx.fillStyle = ink
      ctx.font = 'bold 90px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(text, 256, 96, 490)
      const map = new T.CanvasTexture(c)
      map.colorSpace = T.SRGBColorSpace
      const sign = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }))
      sign.position.copy(offset(m, x, y))
      sign.lookAt(offset(m - 3, x, y))
      group.add(sign)
      return sign
    }
    for (const [m, side, label] of detail?.warnings ?? [])
      if (m >= start && m < end) {
        post(m, side * 5.2, 5.6, 0.16, iron)
        cross(m, side * 5.2, side * 2.2, 5.55, 0.1, 0.1, dark)
        box(m, side * 3.45, 5.06, 2.05, 0.77, 0.24, dark)
        board(m - 0.13, side * 3.45, 5.06, label, 1.94, 0.62, 0x241d27, '#ff434e')
      }
    for (const [m, side, len] of detail?.roadExits ?? [])
      if (m >= start && m < end) {
        const p = frame(m)
        const forward = p.center
          .clone()
          .sub(frame(m - 6).center)
          .setY(0)
          .normalize()
          .addScaledVector(p.right, side * 0.46)
        const lateral = new T.Vector3(-forward.z, 0, forward.x).normalize()
        const at = (d: number, x: number, y: number) =>
          p.center.clone().addScaledVector(forward, d).addScaledVector(lateral, x).addScaledVector(up, y)
        q.beam(at(-2, 0, -0.28), at(len, 0, -0.28), 10.2, 0.35, iron)
        for (const x of [-4.6, 0, 4.6])
          q.beam(at(x * side < 0 ? 16 : 5, x, -0.09), at(len, x, -0.09), 0.13, 0.02, x ? white : yellow)
        for (let i = 0; i < 10; i++)
          q.beam(at(10, i * 0.9 - 4.1, -0.09), at(13, i * 0.9 - 4.1, -0.09), 0.46, 0.022, white)
        for (const s of [-1, 1]) {
          for (let i = 16; i < len; i += 3)
            q.add(at(i, s * 4.85, 0.39), new T.Vector3(0.1, 1.1, 0.1), new T.Quaternion(), white)
          q.beam(at(16, s * 4.85, 0.69), at(len, s * 4.85, 0.69), 0.12, 0.26, white)
        }
        for (let i = 0; i < 42; i += 3) {
          const x = -side * 3.1
          post(m + i, x, 2.12, 0.11, iron)
          for (let h = 0; h < 3; h++) run(m + i, x, 1.1 + 0.49 * h, 0.065, 0.065, 3.1, iron)
          if (i % 6 === 0) clutter(m + i, x * 1.7)
        }
      }
    for (const m of detail?.junctions ?? [])
      if (m >= start && m < end) {
        box(m, 0, -0.15, 24, 0.2, 6.5, iron)
        for (const side of [-1, 1])
          for (let i = 0; i < 4; i++) box(m, side * (1.95 + 0.87 * i), -0.011, 0.45, 0.015, 2.7, white)
      }
    for (const [a, b, file, plants] of detail?.surfaces ?? []) {
      if (a >= start && a < end && asphalt) {
        const map = texture(file)
        map.wrapS = map.wrapT = T.ClampToEdgeWrapping
        ribbon(
          group,
          offset,
          a,
          b,
          new T.MeshStandardMaterial({ map, roughness: 0.93, side: T.DoubleSide }),
          true,
        )
        ribbon(group, offset, a, b, asphalt)
      }
      for (const [m, x, r] of plants) if (m >= start && m < end) clutter(m, x, r)
    }
    for (const [m, side, kind] of detail?.fixtures ?? [])
      if (m >= start && m < end) {
        const x = side * 5.66
        if (kind === 'signal') {
          post(m, x, 5.18, 0.14, iron)
          cross(m, x, side * 2.56, 5.11, 0.11, 0.12, iron)
          const cx = 3.43 * side
          box(m, cx, 4.74, 1.57, 0.5, 0.23, 0x354243)
          for (const i of [-1, 0, 1]) {
            const lens = new T.Mesh(
              new T.CircleGeometry(0.168, 20),
              new T.MeshBasicMaterial({ color: i === -1 ? 0x43df9a : 0x182527 }),
            )
            lens.position.copy(offset(m - 0.13, cx + i * 0.49, 4.74))
            lens.lookAt(offset(m - 4, cx + i * 0.49, 4.74))
            group.add(lens)
            box(m - 0.24, cx + i * 0.49, 4.94, 0.39, 0.043, 0.34, iron)
          }
          for (let k = 0; k < 6; k++) box(m, x, 0.28 + k * 0.23, 0.16, 0.2, 0.16, k % 2 ? dark : yellow)
        } else if (kind === 'grove') {
          for (let i = 0; i < 6; i++) clutter(m + i * 1.8, side * (7.9 + rand() * 1.5), 3 + rand() * 2.4)
        } else if (kind === 'cones') {
          for (let i = 0; i < 4; i++) {
            const z = m + 1.4 * i
            box(z, x, 0.19, 0.4, 0.07, 0.39, dark)
            for (let k = 0; k < 6; k++)
              box(z, x, 0.27 + 0.1 * k, 0.28 - 0.042 * k, 0.1, 0.28 - 0.042 * k, k === 3 ? white : 0xd53c26)
          }
        } else if (kind === 'meter') {
          box(m, x, 1.08, 0.76, 1.86, 0.69, 0xeeb331)
          box(m - 0.36, x, 1.51, 0.56, 0.53, 0.05, dark)
          box(m - 0.38, x, 1.04, 0.35, 0.18, 0.04, white)
        } else {
          post(m, x, 3.54, 0.072, iron)
          const parking = kind === 'parking',
            speed = kind === 'speed'
          const bg = parking ? 0x244980 : speed ? 0xd33b2f : 0xe7e0c8
          box(m, x, 3.14, 0.91, 1.02, 0.15, bg)
          board(
            m - 0.095,
            x,
            3.14,
            parking ? 'P' : speed ? '30' : '〒',
            0.85,
            0.89,
            bg,
            parking || speed ? 'white' : '#cd3223',
          )
          if (parking) board(m - 0.09, x, 2.33, '← 駐車場', 1.08, 0.43, 0xf0efea, '#263459')
        }
      }
    if (surface) {
      terrain(group, offset, start, end, texture('land-' + start + '.webp'), surface, has)
      yield
      const saved = seed
      for (const [m, x, kind] of data.land ?? []) {
        if (m < start || m >= end) continue
        if (kind === 'tuft') wild?.scatter(m, x, -0.55)
        else if (kind === 'tree') clutter(m, x, 1.7 + rand() * 1.8)
        else if (['shrub', 'hedge', 'sapling', 'fence', 'verge'].includes(kind)) garden(m, x, kind)
        else {
          if (kind === 'driveway') {
            box(m, x, -0.55, 5.1, 0.065, 2.76, 0x92908c)
            for (const d of [-0.68, 0.68])
              box(m + d, x + Math.sign(x) * 1.86, -0.46, 0.14, 0.12, 0.54, 0xcecbc0)
          } else for (const d of [-1.4, 1.4]) cross(m + d, x - 2.4, x + 2.4, -0.53, 0.018, 0.09, white)
          if (kind === 'bay') continue
          const q = new T.Quaternion().setFromRotationMatrix(
            new T.Matrix4().lookAt(frame(m).right.clone().multiplyScalar(-Math.sign(x)), new T.Vector3(), up),
          )
          cars.push([offset(m, x, kind === 'driveway' ? -0.515 : -0.545), q, Math.floor(m + x)])
          box(m, x, kind === 'driveway' ? -0.508 : -0.535, 3.68, 0.012, 1.6, 0x353535)
        }
      }
      seed = saved
    }
    for (const [m, side] of detail?.cars ?? [])
      if (m >= start && m < end) vehicle(m, side * 3.89, -0.031, -side, Math.floor(m * 7))
    for (let m = start; m < end; m += 1.5) {
      if ((m - start) % 15 === 0) yield
      const tunnel = has('tunnel', m),
        street = has('street_running', m),
        bridge = has('bridge', m),
        coast = has('coast', m),
        deck = has('elevated', m),
        hall = has('elevated_indoor_terminal', m)
      const fork = detail?.roadExits?.find(([d]) => m >= d && m < d + 21)?.[1]
      const crossing = crossings.some((n) => Math.abs(n - m - 0.75) < 3.2)
      const station = stations.find((s) => !s.signalOnly && s.m - 61 < m && m < s.m + 10)
      const arm = branches.filter(([a, b]) => m >= a && m <= b)
      const left = Math.min(0, ...arm.map((a) => a[2])),
        right = Math.max(0, ...arm.map((a) => a[2]))
      const half = (data.gauge + 0.066) / 2
      const embedded = street || crossing
      run(m, 0, -0.36, 3.55, 0.34, 1.54, 0xb5aea6, 4)
      if (wild && !embedded && !deck && !bridge && !tunnel && !station) {
        for (const side of [-1, 1]) {
          // Only the outside shoulder is clear at passing loops and sidings.
          if (arm.some((branch) => branch[2] * side > 0)) continue
          const density = Math.sin(m * 0.23 + side * 2) + Math.sin(m * 0.57 + side)
          if (density > -0.32 && !crossings.some((c) => Math.abs(c - m) < 5)) {
            wild.scatter(m + 0.75, side * 1.52, -0.19)
            if (density > (has('hills', m) ? 0.45 : 1.53)) wild.scatter(m + 0.75, side * 1.52, -0.19, true)
          }
        }
      }
      if (!embedded)
        for (const d of [m, m + 0.75]) box(d, 0, -0.152, 2.12, 0.13, 0.216, street ? iron : 0x938e80)
      for (const side of [-1, 1]) {
        run(m, side * half, -0.066, 0.066, 0.132, 1.5, 0xa7a59e, 1)
        if (embedded) run(m, side * (half - 0.08), -0.037, 0.083, 0.04, 1.5, dark)
      }
      for (const [a, b, x, kind] of arm) {
        const split = (d: number) =>
          x *
          T.MathUtils.smoothstep(
            Math.min(kind === 'start' ? 100 : d - a, kind === 'siding' ? 100 : b - d),
            0,
            Math.abs(x) > 5 ? 44 : 32,
          )
        const at = split(m),
          next = split(m + 1.5)
        q.beam(
          offset(m, at, -0.38),
          offset(m + 1.5, next, -0.38),
          3.4,
          0.34,
          data.groundDetail ? 0xb5aea6 : 0x585652,
          data.groundDetail ? 4 : 0,
        )
        for (const side of [-1, 1])
          q.beam(
            offset(m, at + side * half, -0.065),
            offset(m + 1.5, next + side * half, -0.065),
            0.066,
            0.13,
            0x989795,
            1,
          )
        if (Math.abs(at) > 0.67 && Math.abs(at) < 1.65) {
          run(m, Math.sign(x) * 0.45, -0.04, 0.05, 0.07, 1.51, iron, 1)
          run(m, -Math.sign(x) * 0.45, -0.04, 0.05, 0.07, 1.51, iron, 1)
        }
        if (kind === 'siding' && b - m < 1.5) {
          box(m, x, 0.55, 1.95, 1.12, 0.36, iron)
          box(m - 0.22, x, 0.87, 1.78, 0.17, 0.06, white)
        }
        if (Math.abs(at) > 1)
          for (const d of [m, m + 0.75]) box(d, split(d), -0.164, 2.1, 0.125, 0.2, 0x888478)
        q.beam(offset(m, at, 5.04), offset(m + 1.5, next, 5.04), 0.023, 0.023, iron)
      }
      run(m, 0, 5.04, 0.024, 0.024, 1.5, dark)
      if (!tunnel && !hall) run(m, 0, 5.68, 0.028, 0.028, 1.5, iron)
      if (m % 30 === 0 && !tunnel && !hall && !crossing && !station) {
        const x = left - (street ? 5.5 : coast ? 1.3 : 3),
          z = right + (street ? 5.5 : 3)
        if (!coast && !street && fork !== -1) post(m, x, 6.65, 0.19, iron)
        if (street) {
          cross(m, x, z, 6.76, 0.075, 0.086, iron)
          for (let j = 0; j < 24; j++)
            q.beam(
              offset(m, x + (j * (z - x)) / 24, 6.34 + (j % 2) * 0.42),
              offset(m, x + ((j + 1) * (z - x)) / 24, 6.76 - (j % 2) * 0.42),
              0.04,
              0.042,
              iron,
            )
        }
        if (street) post(m, x, 6.65, 0.18, iron)
        if (fork !== 1) post(m, z, 6.65, 0.19, iron)
        cross(m, x, z, 6.34, 0.15, 0.18, iron)
        for (const n of coast || fork === -1 ? [z] : fork === 1 ? [x] : [x, z])
          q.beam(offset(m, n, 5.25), offset(m, n - Math.sign(n) * 1.28, 6.3), 0.08, 0.08, iron)
        box(m, 0, 5.7, 0.07, 1.3, 0.07, dark)
      }
      if (station && m % 18 === 0 && !hall) {
        cross(m, left - 3.55, right + 3.55, 5.92, 0.12, 0.14, iron)
        for (const x of [left - 3.55, right + 3.55]) post(m, x, 6.06, 0.145, iron)
      }
      if (m % 6 === 0) box(m, 0, 5.35, 0.018, 0.62, 0.018, dark)
      if (m % 3 === 0) {
        const floor = deck ? -6.9 : -0.63
        for (const s of [-1, 1]) {
          const w = coast && s < 0 ? 15 : 52
          if (!bridge)
            run(m, (w * s) / 2, floor - 0.7, w + 1, 1.4, 4.6, has('hills', m) ? 0x65724e : 0x97978a)
        }
        if (!deck && !coast && !street && !tunnel && !station && !crossing && !arm.length) {
          const s = rand() > 0.5 ? -1 : 1
          if (has('hills', m) || (!data.land && rand() < 0.16)) clutter(m, s * (5.9 + rand() * 4))
          for (const side of [-1, 1])
            if (side !== fork) {
              const x = side * 2.5
              const low = Math.cos(m * 0.052 + side) > 0.15
              const top = low ? 0.02 : 0.79
              run(m, x, (top - 0.66) / 2, 0.15, top + 0.66, 3.08, 0xd0ccc4, 3)
              run(m, x, top, 0.21, 0.07, 3.09, 0xb1b1a9)
              if (low) {
                post(m, x, 0.88, 0.055, iron)
                post(m + 3, x, 0.88, 0.055, iron)
                for (const h of [0.19, 0.79]) run(m, x, h, 0.042, 0.045, 3.08, 0x7b8686, 1)
              }
              // Low cable duct and joint cover at the ballast shoulder.
              run(m, side * 2.08, -0.33, 0.36, 0.43, 3.03, 0x85847d)
              run(m, side * 2.08, -0.099, 0.38, 0.057, 2.94, 0xa3a199)
            }
        }
      }
      if (has('hills', m) && m % 6 === 0) {
        for (const side of [-1, 1]) {
          if (coast && side < 0) continue
          const x = side * (arm.length || station ? 15 : 10)
          box(m, x, 1.3, 8, 5.5, 6.5, 0x626659, 3)
          clutter(m, x)
          clutter(m + 2, x + side * 3)
        }
      }
      if (tunnel) {
        if (spans.tunnel.some(([l, r]) => m - l < 1.5 || r - m < 1.5)) {
          const edge = spans.tunnel.some(([l]) => m - l < 1.5) ? m - 0.4 : m + 1.8
          for (let i = 0; i < 24; i++) {
            const point = (a: number) =>
              offset(edge, 3.55 * Math.cos((a * Math.PI) / 24), 3.34 + 3.55 * Math.sin((a * Math.PI) / 24))
            q.beam(point(i), point(i + 1), 1.08, 0.78, i % 3 ? 0x777066 : 0x998b7b)
          }
          for (const side of [-1, 1]) box(edge, side * 3.57, 1.42, 0.83, 4, 1.1, 0xb6ae9d, 3)
        }
        box(m, 0, 8.05, 15, 2.95, 2.48, 0x6d705e, 3)
        if (m % 3 === 0) {
          for (const x of [-6, -3, 0, 3, 6])
            q.add(
              offset(m, x, 9.2 + rand() * 1.2),
              new T.Vector3(7, 6, 1),
              new T.Quaternion().setFromAxisAngle(up, rand() * 3),
              0xd0dcbd,
              2,
            )
        }
        for (const side of [-1, 1]) box(m, side * 6.5, 3, 6, 8.5, 2.2, 0x64655c, 3)
        if (m % 3 === 0) {
          for (const side of [-1, 1]) clutter(m, side * 5.9)
          for (let i = 0; i < 6; i++)
            q.add(
              offset(m, rand() * 12 - 6, 10 + rand() * 3),
              new T.Vector3(8, 8, 1),
              new T.Quaternion().setFromAxisAngle(up, rand() * 6),
              0xbccc87,
              2,
            )
        }
      }
      if (street) {
        const junction = detail?.junctions.some((d) => Math.abs(d - m - 0.75) < 3.6)
        if (!asphalt) run(m, 0, -0.059, 2.84, 0.063, 1.55, 0xbd965f)
        for (const s of [-1, 1]) {
          run(m, s * (half + 0.08), -0.018, 0.067, 0.018, 1.53, iron)
          run(m, s * 1.44, -0.016, 0.105, 0.016, 1.15, white)
          if (!junction) {
            run(m, s * 5.16, 0.01, 0.18, 0.12, 1.6, 0xb3b1a9)
            run(m, s * 5.75, 0.04, 1.35, 0.21, 1.82, 0xb6afa3)
            if (m % 9 === 0) box(m, 4.94 * s, -0.018, 0.22, 0.02, 0.68, dark)
          }
          if (m % 9 === 0 && !junction && rand() < 0.27) {
            box(m, s * 5.8, 0.41, 0.72, 0.57, 0.45, 0x7f604e)
            for (let j = 0; j < 4; j++)
              q.add(
                offset(m, s * 5.8, 0.99),
                new T.Vector3(1.24, 1.36, 1),
                new T.Quaternion().setFromAxisAngle(up, 0.73 * j),
                0x9bca83,
                2,
              )
          }
          for (let j = 0; j < (s > 0 ? 7 : 3); j++) {
            const height = (p: number) => 6.8 + j * 0.34 - 0.46 * Math.sin((Math.PI * (p % 30)) / 30)
            const x = (5.22 + (j % 3) * 0.17) * s
            q.beam(offset(m, x, height(m)), offset(m + 1.5, x, height(m + 1.5)), 0.031, 0.031, dark)
          }
          if (m % 30 === 0) {
            box(m, 5.5 * s, 5.2, 0.43, 0.91, 0.54, 0x8a908e, 1)
            box(m, 5.5 * s, 7.75, 0.18, 2.53, 0.18, iron)
            for (const h of [6.8, 7.82, 8.84]) cross(m, 4.94 * s, 6 * s, h, 0.08, 0.09, dark)
          }
        }
      }
      if (embedded) {
        box(m + 0.75, 0, -0.132, street ? 10.8 : 24, 0.19, street ? 1.94 : 2.55, 0x66686b)
        if (crossing && coast) {
          run(m, 0, -0.055, 4.5, 0.059, 1.54, 0xbf8142)
          for (const x of [-1.93, 1.93]) run(m, x, -0.015, 0.18, 0.019, 1.55, yellow)
        }
      }
      if (deck || bridge) {
        run(m, 0, -0.99, 5.4, 1.42, 1.66, bridge ? 0x446b60 : 0x989996)
        if (m % 15 === 0) box(m, 0, -4, 2.2, 6, 1.8, 0x888984)
        for (const s of [-1, 1]) {
          if (station) continue
          run(m, s * 2.37, 0.44, 0.2, 1.48, 1.62, bridge ? 0x558777 : 0xb5b4ad)
          run(m, s * 2.37, 1.26, 0.15, 0.14, 1.6, iron)
        }
      }
      if (coast) {
        if (!station) {
          for (let i = 0; i < 4; i++)
            run(m, right + 2.65 - i * 0.18, 6.73 + i * 0.23, 0.026, 0.026, 1.51, dark)
        }
        if (!station && !crossing) {
          const x = right + 2.76
          const terrace = has('terrace', m),
            tall = has('coastWall', m)
          const top = terrace ? 0.62 : tall ? 2.14 : 1.02
          run(m, x, (top - 0.78) / 2, 0.37, top + 0.78, 1.68, 0x8b8982, 3)
          run(m, x, top, 0.47, 0.13, 1.62, 0xb5b3ac)
          if (terrace) {
            for (let j = 0; j < 6; j++) post(m + j * 0.25, x, 1.86, 0.035, 0x858586)
            run(m, x, 1.89, 0.09, 0.08, 1.56, iron)
            run(m, 6.2, 1, 0.5, 4.2, 1.86, 0xc2b9a4, 3)
          } else if (tall) {
            run(m, x + 1.61, 1.25, 3.03, 2.45, 1.79, 0x667044)
            if (m % 3 === 0) clutter(m, x + 2.63)
            for (let j = 0; j < 4; j++) {
              q.add(
                offset(m + j * 0.43, x + 0.38 + rand() * 0.35, 2.73 + rand() * 0.7),
                new T.Vector3(2.33, 2.12, 1),
                new T.Quaternion().setFromAxisAngle(up, rand() * 3),
                0xabcf75,
                2,
              )
            }
          } else if (m % 6 === 0 && rand() < 0.52) clutter(m, x + 3.2)
        }
        run(m, -8.05, -0.5, 10.3, 0.34, 1.54, 0x898b8c, 5)
        for (const x of [-3.2, -7.95, -12.6]) run(m, x, -0.32, 0.12, 0.02, 1.64, x === -7.95 ? yellow : white)
        if (m % 3 === 0 && !crossing) for (const x of [-2.4, -13.45]) post(m, x, 1.12, 0.09, iron)
        if (m % 42 === 0 && !crossing) {
          post(m, -3.53, 7.4, 0.14, 0xbdbdb8)
          cross(m, -5.13, -3.53, 7.39, 0.12, 0.25, iron)
          box(m, -4.94, 7.3, 0.79, 0.12, 0.3, white)
        }
        if (!crossing)
          for (const x of [-2.4, -13.45])
            for (const h of [0.22, 0.53, 0.94]) run(m, x, h, 0.11, 0.14, 1.57, x === -2.4 ? 0x515755 : white)
        run(m, -14, -6, 1.9, 11.8, 2.5, 0x797c77)
        if (m % 15 === 0 && !crossings.some((d) => Math.abs(m - d) < 11)) {
          const x = rand() > 0.45 ? -5.8 : -10.3
          vehicle(m, x, -0.33, x < -8 ? 1 : -1, Math.floor(m / 15))
        }
      }
      if (hall) {
        for (const side of [-1, 1]) run(m, side * 6.1, 0.38, 4, 0.99, 1.95, 0xe0ddcd)
        if (m % 6 === 0) for (const side of [-1, 1]) box(m, side * 2.8, 6.7, 0.2, 0.11, 5.7, 0xfffaf0)
      }
      if (tunnel || hall) {
        const r = hall ? 7.6 : 3.22
        for (const s of [-1, 1]) run(m, s * r, 1.35, 0.34, 4.2, 1.95, hall ? 0xcbc7b9 : 0x44423e)
        for (let j = 0; j < 16; j++) {
          const xy = (i: number) =>
            offset(
              m + 0.75,
              r * Math.cos((i * Math.PI) / 16),
              3.38 + (hall ? 4 : r) * Math.sin((i * Math.PI) / 16),
            )
          if (tunnel && m % 6 === 0) q.beam(xy(j), xy(j + 1), 0.26, 0.41, 0x7d7b72)
          q.beam(xy(j), xy(j + 1), 2.12, 0.22, hall ? (j % 4 === 2 ? 0xeaf5f5 : 0xbebbad) : 0x3b3935)
        }
        if (m % 6 === 0)
          for (const s of [-1, 1]) box(m, s * (hall ? 4 : 2.75), 3.18, 0.16, 0.14, 2.7, 0xffedbb)
      }
    }
    for (const m of crossings)
      if (m >= start && m < end) {
        for (const side of [-1, 1]) {
          if (has('coast', m)) {
            const z = m + side * 4.3
            for (let j = 0; j < 4; j++)
              for (let k = 0; k < 4; k++)
                box(z + 0.17 * k, -3.98, 0.015 + j * 0.183, 0.61, 0.182, 0.17, (k + j) % 2 ? white : 0xbb3342)
            box(z + 0.255, -3.98, 0.72, 0.68, 0.12, 0.73, yellow)
            box(m + side * 3.6, side * 2.4, 0.51, 0.59, 1.16, 0.64, 0x777970, 1)
            box(m - 3 * side, side * 2.45, 2.63, 0.89, 0.53, 0.22, dark)
          }
          post(m - 3 * side, side * 2.45, 3.85, 0.13, dark)
          for (let j = 0; j < 7; j++)
            box(m - 3 * side, side * 2.45, j * 0.46 + 0.18, 0.15, 0.22, 0.15, yellow)
          for (const k of [-1, 1])
            q.beam(
              offset(m - 3 * side, side * 2.45 - 0.45, 3.41 - k * 0.45),
              offset(m - 3 * side, side * 2.45 + 0.45, 3.41 + k * 0.45),
              0.13,
              0.1,
              yellow,
            )
          for (const k of [-0.19, 0.19]) {
            const x = side * 2.45 + k,
              z = m - 3 * side
            box(z, x, 2.63, 0.35, 0.36, 0.28, dark)
            box(z - 0.18, x, 2.82, 0.34, 0.053, 0.28, dark)
          }
        }
      }
    for (const s of stations) {
      if (s.signalOnly || s.m < start || s.m >= end) continue
      const [side, len, w, kind] = platforms[s.code]
      const color = kind === 'timber' ? 0x593e2e : kind === 'green' ? green : 0x757d7b
      const sides =
        kind === 'hall' ||
        kind === 'terminal' ||
        (side === -1 && branches.some(([l, r, , type]) => type === 'loop' && s.m > l && s.m < r))
          ? [side, -side]
          : [side]
      for (const dir of sides) {
        const edge =
          dir === side || kind === 'hall'
            ? 1.55
            : 1.55 + (branches.find(([l, r]) => s.m > l && s.m < r)?.[2] ?? 0)
        const center = dir * (edge + w / 2)
        for (let i = 0; i < len; i += 2) {
          const m = s.m + 5 - i
          box(m, center, 0.12, w, 1.58, 2.12, 0x8a8b85, 8)
          box(m, center, 0.922, w, 0.08, 2.09, 0xdad7cd, 6)
          box(m, dir * (edge + 0.33), 0.969, 0.31, 0.035, 2.05, yellow, 7)
          box(m, dir * (edge + 0.073), 0.967, 0.11, 0.024, 2.05, white)
          if (kind === 'coast') {
            box(m, center - dir * (w / 2 + 0.13), 4.16, 0.14, 0.25, 2.04, 0x574d3f)
            box(m, center + dir * (w / 2 - 0.19), 3.22, 0.1, 1.94, 2.04, 0x71695c)
            for (let j = 0; j < 6; j++)
              box(m - 0.82 + j * 0.33, dir * (edge + 0.33), 0.992, 0.25, 0.017, 0.049, 0xd68f20)
            if (i % 8 === 0) {
              box(m, center + dir * 0.9, 2.68, 0.14, 1.41, 1.04, white)
              box(m, center + dir * 0.81, 2.74, 0.04, 1.12, 0.81, i % 16 === 0 ? 0x347a8e : 0x436757)
            }
          }
          if (i % 6 === 0) {
            box(m, center + dir * 0.5, 2.56, 0.14, 3.17, 0.14, color)
            box(m, center, 4.03, w + 0.22, 0.16, 0.16, color)
            if (kind !== 'hall') box(m, center, 3.92, 0.12, 0.09, 2.85, white)
          }
          if (i % 6 === 0 && kind !== 'hall') {
            q.beam(
              offset(m, center + dir * 0.5, 3.18),
              offset(m, center - dir * (w / 2), 4.02),
              0.12,
              0.14,
              color,
            )
            q.beam(
              offset(m, center + dir * 0.5, 3.33),
              offset(m, center + dir * (w / 2), 4.02),
              0.12,
              0.14,
              color,
            )
          }
          if (kind !== 'hall')
            box(m, center, 4.26, w + 0.42, 0.24, 2.13, kind === 'timber' ? 0x403b37 : 0x667375)
          if (kind !== 'island') {
            box(m, dir * (edge + w - 0.09), 1.6, 0.12, 1.36, 2.12, kind === 'green' ? green : 0xbbc0bd)
            if (i % 4 === 0) box(m, dir * (edge + w - 0.09), 2.76, 0.11, 2.7, 0.11, color)
          }
          if (i % 18 === 6) box(m, center + dir * 0.64, 1.39, 0.53, 0.18, 2.52, green)
        }
        if (dir === side)
          for (const k of [8, Math.max(15, len - 9)]) sign(group, s, frame(Math.max(0, s.m - k)), dir)
      }
      if (kind === 'hall') {
        box(s.m + 14, 0, 3.55, 15.6, 8, 0.6, 0xcfc3ab)
        for (let i = -5; i <= 5; i++) box(s.m + 13.6, i * 1.24, 2.15, 1.08, 2.4, 0.18, 0x47585c)
        for (let i = -4; i <= 4; i++) box(s.m + 12, i * 1.5, 1.25, 0.51, 0.91, 1.22, green)
        cross(s.m + 13, -7, 7, 4.15, 0.38, 0.18, green)
        box(s.m + 10, 0, 0.66, 2.1, 1.23, 0.41, green)
        cross(s.m + 9.6, -0.96, 0.96, 1.18, 0.21, 0.17, white)
      }
    }
    // Extrude actual clipped outlines. Batch per section and keep openings on the rail-facing walls.
    const glazing = new WindowBatch()
    const uv: number[] = [],
      finish: number[] = []
    const faces: number[] = [],
      colors: number[] = []
    const tri = (a: number[], b: number[], c: number[], color: number, roofFace = false) => {
      faces.push(...a, ...b, ...c)
      if (walls && roofFace) {
        // Roof triangles have no vertical finish.
        uv.push(0, 0, 1, 0, 0, 1)
        finish.push(-1, 0, -1, 0, -1, 0)
      }
      const rgb = new T.Color(color).toArray()
      colors.push(...rgb, ...rgb, ...rgb)
    }
    for (const home of stacks.get(key) ?? []) {
      yield
      const [m, h, tint, coords, matched] = home
      const finishIndex = finishes.indexOf(finishByHome.get(home) ?? 'p')
      const phase = Math.abs(coords[0] * 0.317 + coords[1] * 0.613) % 1
      let perimeter = 0
      const front = fronts.get(home)
      const profile = styles.get(home)
      const streetLot = has('street_running', m) || !!front
      const label = windowLabels.get(home)
      const windowKind =
        (label && windowTypes[windowKeys.indexOf(label[0].toLowerCase())]) || profile?.[0] || 'pair'
      const sash = label?.[1] ?? '-'
      const track = frame(m).center
      const base = track.y - (has('elevated', m) ? 6.9 : 0.74)
      const tinting =
        front?.[0] ||
        tint ||
        [0xccc6b9, 0xe6e0d8, 0xb2bac3, 0xd0b7a0, 0xb7afa2, 0xd6cbb7][Math.floor(rand() * 6)]
      const roof = [0x595959, 0x424e59, 0x905c50, 0x747d80][Math.floor(rand() * 4)]
      const ring: T.Vector2[] = []
      for (let n = 0; n < coords.length; n += 2) ring.push(new T.Vector2(coords[n], coords[n + 1]))
      const winding = T.ShapeUtils.isClockWise(ring) ? 1 : -1
      const pt = (i: number, y: number) => [ring[i].x, base + y, ring[i].y]
      const high = Math.min(54, h)
      const floors = Math.max(1, Math.round(high / 3.25))
      const glass = matched ? 0x395564 : [0x4f6168, 0x64767e, 0x394853][Math.floor(rand() * 3)]
      const originalPitch = streetLot
        ? windowKind === 'wide'
          ? 4
          : windowKind === 'small'
            ? 2.1
            : 2.45 + rand() * 1.12
        : 2.2 + rand() * 1.7
      const pitch =
        windowKind === 'wide'
          ? 3.9
          : windowKind === 'vertical'
            ? 2.05
            : windowKind === 'small'
              ? 2.45
              : originalPitch
      let signed = false
      for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length
        const a = pt(i, -3),
          b = pt(j, -3),
          c = pt(j, high),
          d = pt(i, high)
        if (walls) {
          const u = perimeter
          perimeter += ring[i].distanceTo(ring[j])
          uv.push(u, -3, perimeter, -3, perimeter, high, u, -3, perimeter, high, u, high)
          for (let k = 0; k < 6; k++) finish.push(finishIndex, phase)
        }
        tri(a, b, c, tinting)
        tri(a, c, d, tinting)
        const v = new T.Vector3(...d),
          z = new T.Vector3(...c)
        const mid = v.clone().lerp(z, 0.5)
        const normal = z.clone().sub(v).normalize().cross(up)
        const toward = track.clone().sub(mid)
        toward.y = 0
        const dist = toward.length()
        const outerNormal = normal.clone().multiplyScalar(winding)
        const facing = outerNormal.dot(toward) / Math.max(0.01, dist)
        // A passing train sees the gable end before it is abreast of a house.
        // Add only shallow side lights there, never a second entrance or shop.
        if (dist > 52) continue
        if (facing < 0.075) {
          const span = v.distanceTo(z)
          if (dist < 25 && span > 3 && Math.abs(outerNormal.dot(frame(m).forward)) > 0.73 && facing > -0.85) {
            const bays = Math.min(4, Math.max(1, Math.floor(span / 4)))
            for (let f = 1; f < Math.min(5, floors); f++) {
              for (let col = 0; col < bays; col++) {
                const center = (col + 0.48) / bays
                const half = Math.min(0.74 / span, 0.24 / bays)
                const edge = (t: number) =>
                  v
                    .clone()
                    .lerp(z, t)
                    .setY(base + ((f + 0.58) * high) / floors)
                glazing.add(
                  edge(center - half),
                  edge(center + half),
                  outerNormal,
                  1.08,
                  'pair',
                  phase,
                  sash,
                  glass,
                )
              }
            }
          }
          continue
        }
        const n = Math.min(24, Math.floor(v.distanceTo(z) / pitch))
        let entry = -1
        if (!n) continue
        if (streetLot && dist < 18 && high > 4 && v.distanceTo(z) > 3) {
          const outer = normal.clone().multiplyScalar(normal.dot(toward) < 0 ? -1 : 1)
          const rim = (t: number, y: number) =>
            v
              .clone()
              .lerp(z, t)
              .setY(base + y)
              .addScaledVector(outer, 0.044)
          for (let k = 0; k < 3; k++)
            q.beam(rim(0, high - 0.14 * k), rim(1, high - 0.14 * k), 0.14, 0.047, 0x857f76)
          if (m % 3 === 0)
            for (let k = 0; k < Math.min(58, high * 5 - 14); k++)
              q.beam(rim(0, 3.2 + k * 0.18), rim(1, 3.2 + k * 0.18), 0.029, 0.011, 0x8d8880)
        }
        if (
          !streetLot &&
          dist < 22 &&
          high > 2.7 &&
          v.distanceTo(z) > 3.2 &&
          Math.abs(normal.dot(toward)) > dist * 0.52 &&
          !has('elevated', m)
        ) {
          const outer = normal.clone().multiplyScalar(normal.dot(toward) < 0 ? -1 : 1)
          const edge = (t: number, h: number, out: number) =>
            v
              .clone()
              .lerp(z, t)
              .setY(base + h)
              .addScaledVector(outer, out)
          const trim = matched ? 0x635f58 : 0x888b87
          q.beam(edge(0, 0.41, 0.04), edge(1, 0.41, 0.04), 0.14, 0.38, 0x898780)
          q.beam(edge(0, high - 0.14, 0.1), edge(1, high - 0.14, 0.1), 0.28, 0.13, trim, 1)
          const pipe = m % 2 < 1 ? 0.035 : 0.965
          if (n >= 2 && dist > 4.6 && !has('bridge', m)) {
            entry = pipe < 0.5 ? n - 1 : 0
            const centre = (entry + 0.5) / n
            const step = 1 / v.distanceTo(z)
            const panel = (h: number, w: number, depth: number, height: number, out: number, col: number) =>
              q.beam(
                edge(centre - 0.5 * w * step, h, out),
                edge(centre + 0.5 * w * step, h, out),
                depth,
                height,
                col,
              )
            panel(1.2, 1.12, 0.14, 2.1, 0.075, 0x474642)
            panel(1.18, 0.96, 0.065, 1.99, 0.165, Math.floor(m) % 2 ? 0x765542 : 0x52585b)
            panel(1.53, 0.69, 0.044, 0.61, 0.212, 0x303e43)
            panel(2.35, 1.52, 0.77, 0.11, 0.32, 0x69685f)
            panel(0.21, 1.38, 0.63, 0.23, 0.31, 0xbfbcb0)
            panel(1.03, 0.24, 0.06, 0.055, 0.22, 0xd8d5c5)
          }
          q.beam(edge(pipe, 0.21, 0.12), edge(pipe, high - 0.12, 0.12), 0.09, 0.09, trim, 1)
          for (let y = 0.65; y < high; y += 2.9)
            q.beam(edge(pipe, y, 0.04), edge(pipe, y, 0.195), 0.125, 0.048, 0x514f48)
          if (dist > 5 && Math.floor(m) % 4 !== 0) {
            const t = pipe < 0.5 ? 0.2 : 0.8,
              half = 0.41 / v.distanceTo(z)
            const fixture = (h: number, out: number, w: number, height: number, color: number) =>
              q.beam(edge(t - half, h, out), edge(t + half, h, out), w, height, color)
            fixture(0.66, 0.22, 0.37, 0.58, 0xd4d2c6)
            fixture(0.27, 0.22, 0.39, 0.23, 0x646669)
            for (let row = 0; row < 7; row++) fixture(0.49 + row * 0.054, 0.415, 0.02, 0.024, 0x626762)
            q.beam(edge(t, 0.89, 0.08), edge(t, 1.32, 0.08), 0.046, 0.045, 0xdad4c8)
          }
        }
        const shop =
          streetLot &&
          (front || profile?.[1] !== 'house') &&
          dist < 16 &&
          Math.abs(normal.dot(toward)) > dist * 0.48
        if (shop) {
          if (normal.dot(toward) < 0) normal.negate()
          const edge = (r: number, y: number, out: number) =>
            v
              .clone()
              .lerp(z, r)
              .setY(base + y)
              .addScaledVector(normal, out)
          const strip = (y: number, out: number, w: number, h: number, c: number) =>
            q.beam(edge(0, y, out), edge(1, y, out), w, h, c)
          const canopy = front?.[1] ?? [0x785447, 0x777a78, 0x564f49, 0x45575c][Math.floor(rand() * 4)]
          if (front) {
            for (let j = 0; j < 3; j++) strip(3.05 + j * 0.09, 1.04, 0.02, 0.02, white)
          }
          const kind =
            front?.[3] ?? profile?.[1] ?? (pitch > 3.38 ? 'shutter' : pitch < 2.7 ? 'wood' : 'glass')
          if (kind === 'glass')
            glazing.add(edge(0, 1.86, 0.05), edge(1, 1.86, 0.05), normal, 2.35, 'store', phase, '-', 0x34434a)
          else strip(1.86, 0.065, 0.16, 2.35, kind === 'shutter' ? 0xaea99e : 0x34434a)
          strip(3.28, 0.49, 0.99, 0.19, canopy)
          strip(3.14, 0.98, 0.09, 0.41, canopy)
          strip(2.95, 0.99, 0.1, 0.047, white)
          if (kind === 'shutter')
            for (let j = 0; j < 15; j++) strip(0.84 + j * 0.14, 0.155, 0.043, 0.029, 0x7b7770)
          const bays = kind === 'wood' ? Math.ceil(v.distanceTo(z) / 0.22) : n * 2
          for (let j = 0; j <= bays; j++)
            q.add(
              edge(j / bays, 1.89, 0.17),
              new T.Vector3(0.094, 2.33, 0.094),
              new T.Quaternion(),
              kind === 'wood' ? 0x543a2a : 0xbbb9b2,
            )
          if (kind === 'glass') {
            strip(1.06, 0.18, 0.09, 0.53, canopy)
            strip(2.62, 0.18, 0.12, 0.07, white)
          }
          if (v.distanceTo(z) > 4) {
            const end = edge(0.93, 3.89, 0.26)
            q.add(end, new T.Vector3(0.82, 0.61, 0.58), new T.Quaternion(), 0xd1cbc0)
            for (let k = 0; k < 6; k++)
              q.beam(
                edge(0.86, 3.67 + k * 0.075, 0.59),
                edge(0.99, 3.67 + k * 0.075, 0.59),
                0.05,
                0.027,
                iron,
              )
            q.beam(edge(0.98, 1, 0.27), edge(0.98, high - 0.23, 0.27), 0.082, 0.082, 0x989489)
          }
          if (kind === 'glass') {
            const t = 0.38
            for (let k = 0; k < 3; k++)
              q.beam(
                edge(t, 1.08 + k * 0.48, 0.24),
                edge(t + 0.19, 1.08 + k * 0.48, 0.24),
                0.13,
                0.16,
                [white, 0x789498, 0xb69668][k],
              )
            q.beam(edge(0.19, 1.44, 0.25), edge(0.19, 2.03, 0.25), 0.05, 0.055, white, 1)
          }
          if (front && kind === 'shutter') {
            for (let k = 0; k < 4; k++) strip(3.57 + k * 0.11, 0.18, 0.09, 0.04, 0x918675)
          }
          if (front?.[2] && !signed) {
            const corner = edge(frame(m).forward.dot(z.clone().sub(v)) > 0 ? 0.08 : 0.92, 3.74, 0.82)
            const road = frame(m)
            const delta = corner.sub(road.center)
            const at = m + delta.dot(road.forward),
              x = delta.dot(road.right)
            box(at, x, 3.05, 1.52, 0.59, 0.18, canopy)
            const faceSign = board(at - 0.105, x, 3.05, front[2], 1.43, 0.48, canopy, 'white')
            box(at, x, 3.97, 0.13, 1.33, 0.13, iron)
            const wallText = faceSign.clone()
            wallText.position.copy(edge(0.5, 3.16, 1.064))
            wallText.lookAt(edge(0.5, 3.16, 2))
            wallText.scale.set(Math.min(2.6, v.distanceTo(z) * 0.45), 0.83, 1)
            group.add(wallText)
            board(at - 0.1, x, 4.65, front[2], 1.61, 0.51, 0xf1eee3, '#753339')
            signed = true
          }
        }
        if (dist < 30) q.beam(v, z, 0.27, 0.22, roof)
        for (let floor = shop ? 1 : 0; floor < Math.min(floors, 8); floor++) {
          const y = ((floor + 0.56) * high) / floors
          for (let win = 0; win < n; win++) {
            if (floor === 0 && win === entry) continue
            const kind =
              windowKind === 'balcony' && floor === 0
                ? 'pair'
                : windowKind === 'small' && floor > 0 && !label?.startsWith('S') && (win + 1) % 3 !== 0
                  ? 'pair'
                  : windowKind
            const width =
              kind === 'vertical'
                ? 0.29
                : kind === 'small'
                  ? 0.42
                  : kind === 'wide'
                    ? 0.82
                    : kind === 'balcony'
                      ? 0.77
                      : 0.56 + phase * 0.12
            const sill = Math.min(
              (high / floors) * 0.35,
              kind === 'small'
                ? 0.42
                : kind === 'vertical'
                  ? 0.86
                  : kind === 'balcony'
                    ? 0.92
                    : kind === 'lattice'
                      ? 0.62
                      : 0.71,
            )
            const midY = y + (kind === 'small' ? 0.22 : kind === 'balcony' ? -0.15 : 0)
            const halfWidth = Math.min(
              width / 2,
              ((kind === 'small' ? 0.61 : kind === 'wide' ? 1.85 : 1.28) * n) / v.distanceTo(z),
            )
            const p = v
              .clone()
              .lerp(z, (win + 0.5 - halfWidth) / n)
              .setY(base + midY)
            const e = v
              .clone()
              .lerp(z, (win + 0.5 + halfWidth) / n)
              .setY(base + midY)
            const pane = (t: number, h: number, d: number) =>
              p.clone().lerp(e, t).addScaledVector(up, h).addScaledVector(outerNormal, d)
            glazing.add(p, e, outerNormal, sill * 2, kind, phase, sash, glass)
            if (dist < 28) {
              const trim = sash === 'd' || (sash !== 'f' && phase <= 0.48) ? 0x4b413b : 0xe1dcd2
              // Frame and mullions live in the shader. Keep projecting sills in 3D.
              q.beam(pane(0, -sill, 0.09), pane(1, -sill, 0.09), 0.26, 0.085, trim)
              if (floor > 0 && windowKind === 'balcony') {
                q.beam(pane(0, -sill, 0.39), pane(1, -sill, 0.39), 0.95, 0.14, 0xb7ac9d)
                q.beam(pane(0, 0.06, 0.82), pane(1, 0.06, 0.82), 0.075, 0.066, dark)
                for (let i = 0; i <= 10; i++)
                  q.add(pane(i / 10, -0.42, 0.82), new T.Vector3(0.04, 0.94, 0.04), new T.Quaternion(), dark)
              } else if (streetLot || dist < 14)
                q.beam(pane(0, sill + 0.09, 0.11), pane(1, sill + 0.09, 0.11), 0.28, 0.065, trim)
            }
          }
        }
      }
      if (high < 10.5 && ring.length === 4 && !has('street_running', m)) {
        const peak = ring.reduce((sum, p) => sum.add(p), new T.Vector2()).multiplyScalar(0.25)
        for (let i = 0; i < 4; i++)
          tri(pt(i, high), pt((i + 1) % 4, high), [peak.x, base + high + 1.34, peak.y], roof, true)
      }
      for (const [a, b, c] of T.ShapeUtils.triangulateShape(ring, []))
        tri(pt(a, high), pt(b, high), pt(c, high), roof, true)
    }
    if (faces.length) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(faces, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      g.computeVertexNormals()
      if (walls) {
        g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
        g.setAttribute('finish', new T.Float32BufferAttribute(finish, 2))
      }
      const mesh = new T.Mesh(g, exterior)
      mesh.castShadow = mesh.receiveShadow = true
      group.add(mesh)
    }
    yield
    glazing.flush(group)
    yield
    q.flush(group, bed)
    wild?.flush()
    scene.add(group)
    trafficBatch(group, fleet, cars)
    return group
  }
  // Distant landmarks are drawn at reduced scale around the observer to fit
  // the camera far plane while preserving bearings and apparent dimensions.
  const horizon = new T.Group()
  if (data.island) {
    const [, , radius, h] = data.island
    const geo = new T.SphereGeometry(1, 32, 12)
    for (let i = 0; i < 18; i++) {
      const t = i / 17,
        rise = Math.sin(Math.PI * t) ** 0.5
      const mound = new T.Mesh(
        geo,
        new T.MeshBasicMaterial({ color: [0x748b88, 0x75868a, 0x728986][i % 3], fog: false }),
      )
      mound.scale.set(radius * 0.21, h * (0.22 + 0.72 * rise + 0.08 * Math.sin(i * 4)), radius * 0.18)
      mound.position.set((t - 0.5) * radius * 1.56, 0, (t - 0.5) * radius * 1.16)
      horizon.add(mound)
    }
    for (const [y, w, height] of [
      [h * 1.35, 6, h * 0.94],
      [h * 1.72, 18, 9],
      [h * 1.9, 2, 16],
    ]) {
      const tower = new T.Mesh(unit, new T.MeshBasicMaterial({ color: 0x8e9ea3, fog: false }))
      tower.scale.set(w, height, w)
      tower.position.y = y
      horizon.add(tower)
    }
    scene.add(horizon)
  }
  if (spans.coast?.length) {
    const sea = new T.Mesh(
      new T.PlaneGeometry(23000, 23000),
      new T.ShaderMaterial({
        vertexShader:
          'varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}',
        fragmentShader: `varying vec3 world;
        void main(){
          vec2 v=world.xz;
          float ripple=sin(v.x*3.7+sin(v.y*1.8))+sin(v.y*5.3+sin(v.x*2.2));
          float d=distance(world,cameraPosition);
          vec3 water=mix(vec3(.018,.18,.225),vec3(.09,.27,.34),smoothstep(18.,180.,d));
          water+=vec3(.11,.13,.14)*smoothstep(1.15,2.,ripple)*(1.-smoothstep(30.,180.,d));
          gl_FragColor=vec4(mix(water,vec3(.51,.63,.72),smoothstep(180.,900.,d)),1.);
          #include <colorspace_fragment>
        }`,
      }),
    )
    sea.rotation.x = -Math.PI / 2
    scene.add(sea)
  }
  scene.background = sky
  scene.backgroundBlurriness = 0.012
  const gates = crossings.flatMap((m) =>
    [-1, 1].map((side) =>
      gate(scene, offset, m, side, side * 3.18, 3, 0.87, (k) =>
        offset(m - 3 * side - 0.17, side * 2.45 + k * 0.19, 2.63),
      ),
    ),
  )
  let template: T.Group[] | undefined
  const meets = car
    ? branches
        .filter((b) => b[3] === 'loop')
        .map(([a, b, x]) => {
          const stop = stations.find((s) => s.m > a && s.m < b)!
          // Keep the rear of the reverse consist inside the parallel section.
          stop.reverseM = reverseMarker(a, b, stop.m, 50.4)
          const trains = Array.from({ length: 4 }, () => new T.Group())
          scene.add(...trains)
          return (m: number, op?: Operation) => {
            const wait = op && op.target > a && op.target < b ? op.dwell : 0
            const sign = op?.sign ?? 1
            // Opposing train clears the exit points before departure in either direction.
            const duration = Math.min(stop.dwell ?? 20, 32)
            const active = wait > 0 && wait <= duration
            const head = (sign > 0 ? b : a) + sign * (64 - (1 - wait / duration) * (b - a + 160))
            trains.forEach((car, i) => {
              car.visible = active && Math.abs(stop.m - m) < 500
              if (!car.visible) return
              template ??= Array.from({ length: 4 }, (_, j) =>
                car(sign > 0 ? stations[0].name : stations.at(-1)!.name, j),
              )
              if (!car.children.length) car.add(template[i].clone())
              const p = head + sign * i * 12.6
              const side = (v: number) =>
                x * T.MathUtils.smoothstep(Math.min(v - a, b - v), 0, Math.abs(x) > 5 ? 44 : 32)
              car.position.copy(offset(p, side(p), 0.93))
              car.lookAt(offset(p - 3 * sign, side(p - 3 * sign), 0.93))
              if (i === 3) car.rotateY(Math.PI)
            })
            return active ? head : undefined
          }
        })
    : []
  const queue = sectionQueue(section, (k, group) => cache.set(k, group))
  let previous = -1
  return (distance: number, op?: Operation) => {
    if (data.island) {
      horizon.visible = has('coast', distance)
      if (horizon.visible) {
        const [x, z] = data.island,
          eye = frame(distance).at(0, 2.55)
        const dest = new T.Vector3(x, 0, z)
        const scale = Math.min(0.85, 700 / eye.distanceTo(dest))
        horizon.scale.setScalar(scale)
        horizon.position.copy(eye).lerp(dest, scale)
      }
    }
    let opposing: number | undefined
    for (const fn of meets) opposing = fn(distance, op) ?? opposing
    for (const update of gates) update(distance, op, opposing)
    const id = Math.floor(distance / width)
    // Build immediate neighbours synchronously on teleport. Time-slice distant scenery.
    if (previous !== id) {
      previous = id
      const nearby = (k: number) => k >= id - 2 && k <= id + 4
      for (const [k, obj] of cache) obj.visible = nearby(k)
      queue.retain(nearby)
      for (const delta of [0, 1, -1, 2, -2, 3, 4]) {
        const k = id + delta
        if (k < 0 || k * width >= length || cache.has(k)) continue
        queue.request(k, Math.abs(delta) <= 1)
      }
    }
    queue.update()
    plants.update(distance)
  }
}
