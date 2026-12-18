import { sectionQueue } from './SectionQueue'
import { platformMaterials } from './Platform'
import { addStoneDetail } from './StreetMaterials'
import { tunnelChunk, liningMaterial } from './Tunnel'
import { trackLanes } from './Envelope'
import * as T from 'three'

type Frame = (s: number) => { at: (x: number, y: number) => T.Vector3; forward: T.Vector3 }
type Corridor = {
  crossovers?: number[][]
  merges?: number[][]
  start: number
  end: number
  frame: Frame
  layout: number[][]
  covered: number[][]
  cuttings: number[][]
  river: number[][]
  stations: {
    m: number
    name: string
    code: string
    island: boolean
    lining?: number
    accent?: number
    canopy?: number
    screens?: boolean
    expressPlatform?: boolean
    glazed?: boolean
    vault?: boolean
    hall?: boolean
  }[]
  ground: (s: number, x: number) => number
  shield?: number[][]
  concrete?: T.Texture
  chips?: T.Texture
  gravel: T.Texture
  gauge?: number
  aerialGround?: boolean
}
const inside = (intervals: number[][], s: number) => intervals.some(([a, b]) => a <= s && s < b)
const up = new T.Vector3(0, 1, 0),
  zero = new T.Vector3()
const lamp = 0xfff5dd,
  bed = 0xc2b8a7,
  rail = 0xa8a8a5,
  steel = 0x657178

export function corridor(scene: T.Scene, c: Corridor) {
  const lining = liningMaterial(c.concrete)
  const cube = new T.BoxGeometry()
  const surfaces = [
    new T.MeshStandardMaterial({ roughness: 0.83 }),
    new T.MeshStandardMaterial({ metalness: 0.56, roughness: 0.32 }),
    new T.MeshBasicMaterial(),
    new T.MeshStandardMaterial({ map: c.gravel, bumpMap: c.gravel, bumpScale: 0.085, roughness: 0.93 }),
    ...platformMaterials(),
  ]
  c.gravel.anisotropy = 8
  surfaces[3].onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec3 stone=texture2D(map,vMapUv).rgb;
      float grit=dot(stone,vec3(.31,.51,.18));
      float axis=abs(vMapUv.x/1.45-.5)*4.18;
      float oil=.72+.28*smoothstep(.35,1.12,axis);
      diffuseColor.rgb*=vec3(1.13,1.02,.94)*grit*oil;
    `,
    )
  }
  if (c.chips) addStoneDetail(surfaces[3] as T.MeshStandardMaterial, c.chips)
  const soil = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const groups = new Map<number, T.Group>()
  const materialIndex = (color: number) =>
    color === 0xc1bfb5 ? 4 : color === 0xe4b443 ? 5 : color === 0x877f77 ? 6 :
    color === lamp ? 2 : color === bed ? 3 : color === rail ? 1 : 0
  const signMaterials = new Map<string, T.MeshBasicMaterial>()
  function sign(name: string, code: string) {
    const cached = signMaterials.get(code)
    if (cached) return cached
    const canvas = document.createElement('canvas')
    canvas.width = 768
    canvas.height = 176
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fafaf6'
    ctx.fillRect(0, 0, 768, 176)
    ctx.fillStyle = '#047eb8'
    ctx.fillRect(0, 133, 768, 43)
    ctx.fillStyle = '#18334a'
    ctx.font = 'bold 54px sans-serif'
    ctx.fillText(code, 19, 87)
    ctx.font = 'bold 78px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(name, 465, 95, 530)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    const material = new T.MeshBasicMaterial({ map })
    signMaterials.set(code, material)
    return material
  }
  const lanes = trackLanes(c)
  function* build(id: number) {
    const liningChunk = tunnelChunk()
    const group = new T.Group()
    const batches = surfaces.map(() => [] as [T.Matrix4, number][])
    function box(color: number, pos: T.Vector3, w: number, h: number, l: number, dir?: T.Vector3) {
      const mat = new T.Matrix4()
      if (dir) mat.lookAt(dir, zero, up)
      mat.scale(new T.Vector3(w, h, l)).setPosition(pos)
      batches[materialIndex(color)].push([mat, color])
    }
    const begin = c.start + id * 200
    const end = Math.min(c.end, begin + 200)
    for (let s = begin, j = id * 80; s < end - 1e-6; s += 2.5, j++) {
      if (j % 8 === 0) yield
      const next = Math.min(s + 2.5, end),
        mid = (s + next) / 2
      const a = c.frame(s),
        b = c.frame(next),
        f = c.frame(mid)
      const left = lanes(s),
        right = lanes(next)
      const outer = left[3][0],
        far = right[3][0],
        centre = (outer + far) / 4
      const station = c.stations.find((r) => Math.abs(r.m - mid) < 100)
      const tunnel = inside(c.covered, mid),
        cut = inside(c.cuttings, mid),
        water = inside(c.river, mid)
      const beam = (color: number, x: number, y: number, w: number, h: number, x2 = x, y2 = y) => {
        const p = a.at(x, y),
          q = b.at(x2, y2)
        box(color, p.clone().lerp(q, 0.5), w, h, p.distanceTo(q) + Math.min(0.16, w * 0.031), q.sub(p))
      }
      const post = (color: number, x: number, y: number, w: number, h: number, l = w) =>
        box(color, f.at(x, y), w, h, l, f.forward)
      for (let i = 0; i < 4; i++) {
        const [x, y] = left[i],
          [u, v] = right[i]
        if (i === 1 && x < 0.025 && u < 0.025) continue
        if (i !== 1 || x > 2.1) beam(bed, x, 0.46 + y, 4.18, 0.38, u, 0.46 + v)
        const gauge = (c.gauge ?? 1.067) / 2 + 0.035
        for (const side of [-1, 1]) {
          const dx = side * gauge
          if (tunnel) beam(0x221f1e, x + dx, y + 0.797, 0.24, 0.074, u + dx, v + 0.797)
          beam(0x493932, x + dx, y + 0.82, 0.085, 0.147, u + dx, v + 0.82)
          beam(rail, x + dx, y + 0.91, 0.07, 0.04, u + dx, v + 0.91)
        }
        if (i !== 1 || x > 2.1)
          for (let n = 0; n < 4; n++) {
            const t = (n + 0.5) / 4
            if (!tunnel)
              for (const side of [-1, 1]) {
                const d = side * gauge
                box(
                  0x514740,
                  a.at(x + d, y + 0.806).lerp(b.at(u + d, v + 0.806), t),
                  0.3,
                  0.049,
                  0.18,
                  f.forward,
                )
              }
            box(
              tunnel ? 0x393532 : [0x958e80, 0x8b8478, 0x99968c, 0x9b9485][(j + n) % 4],
              a.at(x, y + 0.71).lerp(b.at(u, v + 0.71), t),
              2.18,
              0.145,
              0.236,
              f.forward,
            )
          }
        beam(0x302b28, x, 5.92 + y, 0.028, 0.028, u, 5.92 + v)
        if (!tunnel && !water && i === 2 && !station && x - left[1][0] > 4) {
          const fence = (left[1][0] + x) / 2
          const endFence = (right[1][0] + u) / 2
          for (const level of [1.08, 1.89]) beam(0x7a756a, fence, level, 0.048, 0.053, endFence)
          post(steel, (fence + endFence) / 2, 1.3, 0.048, 1.27)
        }
        if (!tunnel) {
          const sag = (n: number) => 6.94 - 0.56 * Math.sin((Math.PI * (n % 18)) / 18)
          beam(0x49423e, x, sag(j) + y, 0.024, 0.024, u, sag(j + 1) + v)
          if (j % 3 === 0) post(steel, x, 6.13 + y, 0.022, 0.55)
        }
      }
      for (const [from, to, i, k] of c.crossovers ?? []) {
        if (mid < from || mid >= to) continue
        const x = T.MathUtils.lerp(left[i][0], left[k][0], T.MathUtils.smoothstep(s, from, to))
        const u = T.MathUtils.lerp(right[i][0], right[k][0], T.MathUtils.smoothstep(next, from, to))
        for (const side of [-0.5685, 0.5685]) beam(rail, x + side, 0.91, 0.07, 0.04, u + side)
        beam(0x363432, x, 5.92, 0.024, 0.024, u)
        for (const t of [0.125, 0.375, 0.625, 0.875])
          box(0x706f69, a.at(x, 0.715).lerp(b.at(u, 0.715), t), 2.22, 0.143, 0.232, f.forward)
      }
      const split = left[1][1] < -0.05
      // Independent decks avoid a surface slab cutting through descending express tracks.
      if (split) {
        for (const i of [0, 1, 2, 3]) {
          const [x, y] = left[i],
            [u, v] = right[i]
          beam(0x565454, x, y - 0.2, 4.4, 1, u, v - 0.2)
        }
        for (const side of [-1, 1]) {
          const dx = side < 0 ? 2.37 : outer - 2.37,
            du = side < 0 ? 2.37 : far - 2.37
          if (!station) beam(0x696762, dx, 3.7, 0.24, 7.26, du)
          else if (outer > 17)
            beam(0x696762, side < 0 ? 6.8 : outer - 6.8, 3.7, 0.24, 7.26, side < 0 ? 6.8 : far - 6.8)
        }
        if (left[1][1] < -7.8) beam(0x4b4843, outer / 2, -0.22, outer - 3, 1, far / 2)
      } else beam(0x827d76, outer / 2, -0.34, outer + 6.4, 1.28, far / 2)
      const sidePlatform = !!station && !station.island
      const edge = sidePlatform ? 7.6 : 3.03
      if (tunnel) {
        // Follow the two descending inner rails in their own moving frame.
        if (split) {
          const [x, y] = left[1],
            [u, v] = right[1]
          const w = left[2][0] - x,
            z = right[2][0] - u
          const lower = (col: number, dx: number, dy: number, width: number, h: number, du = dx) =>
            beam(col, x + dx, y + dy, width, h, u + du, v + dy)
          const fixture = (col: number, dx: number, dy: number, width: number, h: number, l = width) =>
            post(col, (x + u) / 2 + dx, (y + v) / 2 + dy, width, h, l)
          if (station?.expressPlatform) {
            lower(0x282526, w / 2, 7.12, w + 5, 0.52, z / 2)
            lower(0xa59a89, w / 2, 1.16, w - 3.35, 1.78, z / 2)
            for (const side of [-1, 1]) {
              const railX = side < 0 ? 0 : w
              const g = railX - side * 1.86
              lower(0xeac558, g - side * 0.4, 2.07, 0.3, 0.04)
              fixture(0xe3dfd4, g, 2.78, 0.17, 1.43, 2.45)
              fixture(0x747779, g + side * 0.1, 3.06, 0.05, 0.64, 1.6)
              fixture(0x375c73, g + side * 0.1, 2.46, 0.05, 0.105, 2.44)
              lower(0xd8cbb1, g - side * 0.62, 5.54, 1.95, 0.29)
              lower(lamp, g, 5.36, 0.15, 0.075)
              for (let k = 0; k < 10; k++) {
                const wall = railX + side * (1.88 + 0.65 * Math.sin((k * Math.PI) / 10))
                lower(j % 9 === 0 ? 0x514f50 : 0xe2d4bf, wall, 0.72 + k * 0.65, 0.26, 0.658)
              }
              if (j % 4 === 0) {
                fixture(0xbdb9ae, g - side * 1.2, 3.75, 0.42, 3.5)
                fixture(lamp, railX + side * 2.04, 3.74, 0.09, 0.51, 1.49)
              }
            }
            for (const dx of [-1.5, -0.84, 0.84, 1.5]) {
              lower(0x555051, dx, 6.52, 0.075, 0.14)
              lower(0x555051, w + dx, 6.52, 0.075, 0.14)
            }
            if (j % 2 === 0) fixture(steel, w / 2, 6.72, w + 4, 0.18, 0.16)
          } else {
            liningChunk.section({
              j,
              a: (dx, dy) => a.at(x + dx, y + dy),
              b: (dx, dy) => b.at(u + dx, v + dy),
              outer: w,
              far: z,
              split: true,
              edge: 2.58,
              station: false,
              shield: inside(c.shield ?? [], mid),
              beam: lower,
              post: fixture,
            })
          }
        }
        liningChunk.section({
          j,
          a: a.at,
          b: b.at,
          outer,
          far,
          split,
          edge,
          station: !!station,
          shield: inside(c.shield ?? [], mid),
          beam,
          post,
        })
        if (station) {
          for (const [rx, ry] of left) {
            if (ry < -0.05) continue
            for (const k of [-1, 1]) beam(0x484646, rx + k * 1.36, 6.64, 0.12, 0.21)
          }
          if (j % 2 === 0) post(0x46443f, centre, 6.78, outer + edge * 2, 0.21, 0.18)
          for (const side of [-1, 1]) {
            const x = side < 0 ? 1.94 : outer - 1.94
            beam(lamp, x, 5.74, 0.13, 0.09)
            beam(station.lining ?? 0xaaa293, x - side * 1.4, 5.94, 3.36, 0.25)
          }
        }
        beam(0x4b4946, outer / 2, 7.52, outer + edge * 2 + 1, 0.68, far / 2)
        if (j % 4 === 0) {
          post(0x514e47, centre, 7.05, outer + edge * 2, 0.32, 0.38)
          for (const [x, y] of left) post(0x292831, x, y + 6.39, 0.09, 0.96)
        }
        if (!station && !split && j % 3 === 0) post(0x787974, centre, 3.83, 0.5, 6.96, 0.8)
      } else if (water) {
        // Two independent bridge spans with a service walkway and inset handrails.
        for (const x of [centre - 0.29, centre + 0.29]) {
          beam(0x535654, x, 1.17, 0.24, 0.93)
          for (const y of [1.58, 2.52]) beam(0xbfc3af, x, y, 0.105, 0.085)
          for (let n = -3; n <= 3; n++)
            box(
              0xa4ada1,
              f.at(x, 2.04).addScaledVector(f.forward, (n * 2.5) / 7),
              0.042,
              0.92,
              0.05,
              f.forward,
            )
        }
        if (j % 16 === 0)
          for (const x of [left[1][0] / 2, (left[2][0] + outer) / 2]) {
            const half = outer / 4 + 0.16
            for (const sign of [-1, 1]) {
              post(0xb8bc95, x + half * sign, 4.19, 0.22, 6.42, 0.23)
              const p = f.at(x + half * sign, 7.36),
                q = f.at(x + (half - 0.65) * sign, 7.98)
              box(0xb8bc95, p.clone().lerp(q, 0.5), 0.22, 0.22, p.distanceTo(q) + 0.09, q.sub(p))
              post(steel, x + sign * half * 0.49, 6.93, 0.065, 2.06)
            }
            post(0xb8bc95, x, 7.98, half * 2 - 1.24, 0.22, 0.23)
          }
      } else if (j % 18 === 0) {
        for (const x of [-2.68, outer + 2.68]) post(steel, x, 3.89, 0.27, 9.56)
        for (const y of [7.65, 8.44]) post(steel, centre, y, outer + 5.8, 0.16, 0.2)
        for (let x = -2.55; x < outer + 2.45; x += 1.2) {
          const d = f.at(x + 1.2, 8.44).sub(f.at(x, 7.65))
          box(steel, f.at(x + 0.6, 8.045), 0.084, 0.09, d.length(), d)
        }
        for (const [x] of left) post(steel, x, 6.82, 0.065, 1.82)
      }
      for (const side of [-1, 1]) {
        const x = side === 1 ? outer + edge : -edge,
          u = side === 1 ? far + edge : -edge
        if (tunnel || cut) {
          if (cut) beam(0x87827c, x - side * 0.4, 0.42, 0.9, 0.52, u - side * 0.4)
          // In open cuts the DEM centre often measures the excavated track itself.
          // Blend toward the bank samples and maintain a smooth portal approach.
          const bank = c.ground(mid, side * 20) * 0.7 + c.ground(mid, side * 40) * 0.3
          const approach = c.covered.reduce(
            (v, [a, b]) =>
              Math.max(
                v,
                1 - T.MathUtils.smoothstep(Math.min(Math.abs(mid - a), Math.abs(mid - b)), 0, 150),
              ),
            0,
          )
          const h = tunnel
            ? 7.2
            : Math.min(8.8, Math.max(1.6 + 5.6 * approach, bank - f.at(0, 0).y + 0.55))
          if (cut) {
            beam(0x707471, x, h + 0.2, 0.69, 0.18, u)
            if (j % 2 === 0) post(0x757771, x - side * 0.29, h / 2, 0.044, h, 0.055)
          }
          beam(tunnel ? (station?.lining ?? 0x85837e) : 0xb2aca2, x, h / 2, 0.56, h + 0.32, u)
          if (tunnel && station) {
            post(0x585959, x - side * 0.292, 3.36, 0.04, 6.74, 0.025)
            for (const level of [1.43, 2.47, 4.15, 5.26, 6.41])
              beam(0x646260, x - side * 0.29, level, 0.035, 0.023, u - side * 0.29)
            beam(0x565459, x - side * 0.31, 1.21, 0.068, 0.78, u - side * 0.31)
            for (const y of [0.97, 1.21, 4.8, 5.05])
              beam(0x383633, x - side * 0.39, y, 0.18, 0.075, u - side * 0.39)
            beam(0x807971, x - side * 0.58, 0.67, 0.85, 0.45, u - side * 0.58)
            if (station) {
              beam(station.accent ?? 0x147ba0, x - side * 0.31, 3.23, 0.06, 0.22, u - side * 0.31)
              if (j % 5 === 0) post(lamp, x - side * 0.34, 4.15, 0.09, 0.42, 1.72)
            }
            if (j % 4 === 0) post(lamp, x - side * 0.44, 5.42, 0.16, 0.12, 1.55)
            if (j % 2 === 0) post(0x555552, x - side * 0.29, 3.6, 0.05, 7, 0.062)
          }
        } else {
          if (!sidePlatform) beam(0x878077, x - side * 0.47, 0.42, 1.14, 0.6, u - side * 0.47)
          if (water) {
            for (const y of [2.12, 2.52, 2.9]) beam(steel, x, y, 0.08, 0.065, u)
            post(steel, x, 2.32, 0.095, 1.38, 0.09)
          }
          beam(water ? steel : 0x989892, x, 1.1, 0.23, water ? 1.15 : 1.95, u)
          beam(0x565e62, x, 2.18, 0.18, 0.11, u)
          if (j % 2 === 0) post(steel, x, 1.43, 0.14, 1.96, 0.14)
          if (water) {
            beam(steel, x, 1.85, 0.32, 0.24, u)
            beam(steel, x, 0.06, 0.55, 1.6, u)
          }
        }
      }
      if (!tunnel && !cut && j % (water ? 16 : 10) === 0) {
        const foot = Math.min(-2, c.ground(mid, 0) - f.at(0, 0).y - 1.3)
        post(0x908f88, centre, foot / 2, outer * 0.74, -foot, water ? 3 : 1.6)
      }
      if (
        tunnel &&
        c.covered.some(([start, end]) => Math.min(Math.abs(start - mid), Math.abs(end - mid)) < 2.5)
      ) {
        post(0x938f85, centre, 7.95, outer + edge * 2 + 1.4, 1.83, 1.8)
        for (const i of [1, 2, 3]) {
          const x = (left[i - 1][0] + left[i][0]) / 2
          post(0x827d75, x, 3.67, 0.68, 7.42, 1.62)
        }
      }
      if (station) {
        const island = station.island
        const width = island ? (outer > 17 ? 5.08 : outer - 3.4) : 5.45
        const px = island ? 1.68 + width / 2 : -1.68 - width / 2
        const accent = station.accent ?? 0x147ba0
        const canopy = station.canopy ?? 0x96958c
        if (station.hall && Math.abs(mid - station.m) < 16) {
          beam(0x89908e, centre, 9.15, outer + 16, 1.12)
          beam(0xbabcb7, centre, 13.16, outer + 16, 0.59)
          for (const x of [-7.3, outer + 7.3]) {
            beam(0x52626b, x, 11.2, 0.17, 3.1)
            post(0xc6c4bd, x, 6.7, 0.44, 12.4, 0.46)
          }
          if (Math.abs(mid - station.m) > 13.5) {
            post(0x436074, centre, 11.2, outer + 15, 2.97, 0.24)
            for (let x = -7; x < outer + 7; x += 1.36) post(0xbcbeba, x, 11.2, 0.095, 3, 0.39)
          }
        }
        if (!tunnel) {
          // Continuous rolled metal roof, with separate radial ribs and purlins.
          const skin = (x: number, y: number, u: number, v: number, color: number, thick: number) => {
            const across = f.at(u, v).sub(f.at(x, y))
            const axis = across.clone().normalize(),
              normal = f.forward.clone().cross(axis).normalize()
            const transform = new T.Matrix4().makeBasis(axis, normal, f.forward)
            transform
              .scale(new T.Vector3(across.length() + 0.018, thick, 2.54))
              .setPosition(f.at((x + u) / 2, (y + v) / 2))
            batches[materialIndex(color)].push([transform, color])
          }
          for (const origin of [px, outer - px]) {
            const side = origin < centre ? -1 : 1
            const span = width / 2 + 0.48
            const arc = (t: number) => [
              origin + side * span * (2 * t - 1),
              6.88 - 0.24 * t - 1.35 * t ** 3,
            ]
            for (let k = 0; k < 9; k++) {
              const [x, y] = arc(k / 9),
                [u, v] = arc((k + 1) / 9)
              skin(x, y, u, v, canopy, 0.13)
              if (j % 2 === 0) {
                const p = f.at(x, y - 0.19),
                  q = f.at(u, v - 0.19)
                box(0xd3d2c9, p.clone().lerp(q, 0.5), 0.13, 0.27, p.distanceTo(q) + 0.04, q.sub(p))
              }
              if (k % 3 === 0) beam(steel, x, y - 0.11, 0.1, 0.17)
            }
            beam(accent, origin - side * span, 6.71, 0.17, 0.39)
            beam(lamp, origin - side * (span - 0.48), 6.43, 0.13, 0.08)
            if (!island) {
              const wall = origin + side * (width / 2 - 0.1)
              beam(0xc3c4bd, wall, 3.04, 0.19, 2.02)
              beam(0x66797c, wall, 4.62, 0.1, 1.16)
              post(0xdddcd2, wall, 4.26, 0.2, 2.8, 0.13)
            }
            if (j % 4 === 0) post(steel, origin, 6.13, 0.18, 0.98)
          }
          if (j % 8 === 0) {
            for (const origin of [px, outer - px]) {
              const dx = origin < centre ? 1 : -1
              post(0x2b2e2f, origin + dx * 1.31, 5.02, 2.03, 0.59, 0.18)
              for (const y of [4.91, 5.1])
                post(y > 5 ? 0xe9b24c : 0xacc7a5, origin + dx * 1.31, y, 1.62, 0.045, 0.2)
              for (const k of [-1, 1]) post(steel, origin + dx * 1.31 + k * 0.72, 5.96, 0.05, 1.37)
            }
          }
          if (station.vault || j % 4 === 0) {
            const radius = centre + (island ? 2.3 : 1.65)
            const curve = (k: number) => [
              centre + radius * (k / 12 - 1),
              7.12 + 1.54 * Math.sin((k * Math.PI) / 24),
            ]
            for (let k = 0; k < 24; k++) {
              const [x, y] = curve(k),
                [u, v] = curve(k + 1)
              if (station.glazed) skin(x, y, u, v, k % 6 < 2 ? 0xb3c9ce : 0x87979a, 0.085)
              if (j % 4 === 0) {
                const p = f.at(x, y - 0.17),
                  q = f.at(u, v - 0.17)
                box(0xd1d4cd, p.clone().lerp(q, 0.5), 0.16, 0.24, p.distanceTo(q) + 0.025, q.sub(p))
              }
            }
          }
        }
        if (!tunnel) {
          if (j % 4 === 0) {
            for (const sign of [-1, 1]) {
              const p = f.at(px, 4.42),
                q = f.at(px + sign * width * 0.37, 5.85)
              box(steel, p.clone().lerp(q, 0.5), 0.15, 0.16, p.distanceTo(q), q.sub(p))
            }
          }
        }
        // Opposite platform, except for a single island above the express tunnel.
        if (!island || outer > 17) {
          const opp = outer - px
          beam(0x877f77, opp, 0.89, width, 2.12, far - px)
          beam(0xc1bfb5, opp, 1.99, width, 0.115, far - px)
          const strip = island ? -2.17 : 2.17
          beam(0xe4b443, outer + strip, 2.06, 0.34, 0.035, far + strip)
          beam(lamp, outer + strip, 5.82, 0.13, 0.075, far + strip)
          if (j % 4 === 0) post(0xbbc4c0, opp, 4, 0.32, 4.16, 0.42)
        }
        beam(0x877f77, px, 0.89, width, 2.12)
        beam(0xc1bfb5, px, 1.99, width, 0.115)
        beam(0xe4b443, island ? 2.17 : -2.17, 2.06, 0.34, 0.035)
        beam(0xf8f5df, island ? 1.8 : -1.8, 2.06, 0.12, 0.032)
        if (tunnel) beam(accent, px, 5.98, width + 0.4, 0.13)
        beam(lamp, island ? 2.5 : -2.5, 5.82, 0.13, 0.075)
        if (j % 4 === 0) post(0xbbc4c0, px, 4, 0.32, 4.16, 0.42)
        if (station.screens ?? tunnel) {
          if (outer > 17) {
            for (const g of [outer - 1.84, outer - 6.52, 6.52]) {
              post(0xdddcd5, g, 2.76, 0.2, 1.39, 2.43)
              post(0x77878a, g, 3.03, 0.23, 0.61, 1.62)
              post(accent, g, 2.34, 0.24, 0.105, 2.44)
            }
          }
          const gate = island ? 1.82 : -1.82
          post(0xd9dddc, gate, 2.72, 0.15, 1.32, 2.42)
          post(0x93999b, gate, 2.24, 0.185, 0.35, 2.44)
          if (j % 4 === 0) {
            post(0x646667, gate, 2.8, 0.23, 1.54, 0.46)
            post(0xe9e9dd, gate, 2.84, 0.25, 1.34, 0.398)
            post(0xffc943, gate, 3.49, 0.264, 0.094, 0.39)
          } else post(0x606770, gate, 2.75, 0.16, 1.19, 0.034)
          post(accent, gate, 3.17, 0.17, 0.12, 2.41)
          post(0x545a60, gate, 3.42, 0.17, 0.07, 2.45)
        }
        if (j % 4 === 0) {
          post(0x555852, px, 5.76, width - 0.1, 0.14, 0.22)
          post(0xa4a9a6, px, 2.2, 0.55, 0.3, 0.6)
        }
        if (j % 12 === 0) {
          const board = new T.Mesh(cube, sign(station.name, station.code))
          board.scale.set(3.16, 0.73, 0.08)
          board.position.copy(f.at(px, 5.18))
          board.lookAt(f.at(px, 5.18).sub(f.forward))
          group.add(board)
        }
      }
    }
    // Terrain strips stay outside the loading envelope, including at tunnel portals.
    const verts: number[] = [],
      colors: number[] = []
    const idx: number[] = []
    const offsets = [-850, -180, -80, -40, -20, -6, 0, 20, 40, 80, 180, 850]
    const tint = new T.Color()
    let row = 0
    for (let s = begin; ; s = Math.min(end, s + 10), row++) {
      const f = c.frame(s)
      const water = inside(c.river, s)
      for (let col = 0; col < offsets.length; col++) {
        const x = offsets[col]
        let y = c.ground(s, x)
        const near = x >= -20 && x <= 40
        if (near) y = Math.min(y, f.at(0, -1.18).y)
        if (water) y = Math.min(y, c.ground(s, 0))
        const v = f.at(x, 0)
        v.y = c.aerialGround ? Math.min(-45, y - 25) : y
        verts.push(...v.toArray())
        const channel = water && c.ground(s, 0) < -19
        tint.setHex(channel ? 0x526f79 : water ? 0x78834e : near ? 0x736e62 : 0x7d8569)
        colors.push(tint.r, tint.g, tint.b)
        if (row && col) {
          const k = row * offsets.length + col,
            n = k - offsets.length
          idx.push(n - 1, n, k, k, k - 1, n - 1)
        }
      }
      if (s >= end) break
    }
    const terrain = new T.BufferGeometry()
    terrain.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    terrain.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    terrain.setIndex(idx)
    terrain.computeVertexNormals()
    const land = new T.Mesh(terrain, soil)
    land.receiveShadow = true
    group.add(land)
    batches.forEach((list, i) => {
      if (!list.length) return
      const mesh = new T.InstancedMesh(cube, surfaces[i], list.length)
      list.forEach(([matrix, color], n) => {
        mesh.setMatrixAt(n, matrix)
        mesh.setColorAt(n, new T.Color(color))
      })
      mesh.receiveShadow = true
      mesh.castShadow = i === 0
      group.add(mesh)
    })
    liningChunk.finish(group, lining)
    return group
  }
  const queue = sectionQueue(build, (k, group) => {
    groups.set(k, group)
    scene.add(group)
  })
  let previous = NaN
  return (m: number) => {
    const id = Math.floor((m - c.start) / 200)
    if (id === previous) return queue.update()
    previous = id
    queue.retain(k => Math.abs(k - id) <= 5)
    for (const [k, g] of groups)
      if (k < id - 5 || k > id + 5) {
        scene.remove(g)
        g.traverse((o) => {
          if (o instanceof T.InstancedMesh) o.dispose()
          else if (o instanceof T.Mesh && o.geometry !== cube) o.geometry.dispose()
        })
        groups.delete(k)
      }
    for (const delta of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) {
      const k = id + delta
      if (k < 0 || c.start + k * 200 >= c.end || groups.has(k)) continue
      queue.request(k, Math.abs(delta) <= 1)
    }
    queue.update()
  }
}
