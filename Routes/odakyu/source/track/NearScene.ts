import { facadeMaterial } from '../../../../route-sdk/railway/Facade'
import { platformMaterials } from '../../../../route-sdk/railway/Platform'
import { crossingApproach } from '../../../../route-sdk/railway/Streets'
import { streetfront } from './Streetfronts'
import { signalBuilder } from './Signals'
import { firstKilometre, surfaceMaterials } from './FirstKilometre'
import * as T from 'three'
import type { frame as trackFrame } from './TrackBuilder'

// Approximate chainage from the inbound POV, viewed in reverse station order.
// [start, end, Japanese, English, platform style]
export const stops = [
  [0, 172, '新宿', 'Shinjuku', 'terminal'],
  [810, 985, '南新宿', 'Minami-Shinjuku', 'side'],
  [1545, 1710, '参宮橋', 'Sangubashi', 'timber'],
  [2605, 2790, '代々木八幡', 'Yoyogi-Hachiman', 'island'],
  [3470, 3705, '代々木上原', 'Yoyogi-Uehara', 'transfer'],
] as const
export const crossings = [578, 731, 986, 1045, 1860, 2078, 2388, 2565, 2798]
export const inStation = (d: number) => stops.some(([a, b]) => d >= a && d <= b)
export const crossing = (d: number) => crossings.some((x) => Math.abs(d - x) < (x === 578 ? 10 : 4))
const spread = (d: number, a: number, b: number) =>
  T.MathUtils.smoothstep(d, a - 100, a) - T.MathUtils.smoothstep(d, b, b + 100)
export const pitch = (d: number) => 4.2 + 5.8 * spread(d, 2595, 2800) + 16.8 * spread(d, 3450, 3800)
export const elevated = (d: number) => d >= 2800 || (d > 1075 && d < 1145)

// Centre, side (-1 left), setback from nearest rail centre, frontage, floors, material, style.
// 01:40:50–01:41:10 cyan glazing, 01:39:00 ochre apartments, 01:37:50 balconies.
export const blocks: [number, number, number, number, number, number, string][] = [
  // Low infill in open plots. Locations and unseen elevations are estimates.
  [602, 1, 7, 21, 3, 0xc1c5c2, 'service'],
  [1090, 1, 7, 20, 5, 0xbaae96, 'flats'],
  [1192, 1, 7, 16, 4, 0xbec5c3, 'flats'],
  [1754, -1, 8, 19, 4, 0xa39687, 'flats'],
  [1825, -1, 8, 12, 2, 0x887468, 'house'],
  [1843, -1, 7, 10, 2, 0xddd6c8, 'house'],
  [1968, 1, 8, 14, 3, 0x786358, 'house'],
  [2059, 1, 8, 10, 2, 0xcfcac0, 'house'],
  [2091, 1, 8, 11, 3, 0x957768, 'house'],
  [2211, 1, 7, 12, 2, 0xd3cbb8, 'house'],
  [2245, 1, 8, 18, 2, 0x827d74, 'house'],
  [2306, 1, 7, 13, 4, 0xcbbca3, 'flats'],
  [2331, 1, 8, 12, 2, 0xe4dfd8, 'house'],
  [2372, -1, 8, 13, 3, 0x8c9f9f, 'house'],
  [2541, -1, 8, 19, 5, 0xc8b5a5, 'flats'],
  [3040, 1, 7, 12, 3, 0xc3b8a3, 'house'],
  [3270, 1, 7, 18, 3, 0xd0d3cf, 'house'],
  [628, -1, 9, 24, 9, 0xd8d8d0, 'service'],
  [661, -1, 10, 22, 9, 0xe2e1d8, 'stairs'],
  [707, -1, 10, 16, 7, 0xe0dfda, 'stairs'],
  [756, -1, 10, 20, 8, 0x565c60, 'office'],
  [758, 1, 9, 27, 4, 0x797d76, 'office'],
  [778, -1, 9, 22, 5, 0xb7b8b5, 'office'],
  [885, -1, 12, 62, 19, 0x356668, 'glass'],
  [940, -1, 13, 36, 13, 0x4f8783, 'glass'],
  [971, 1, 11, 29, 6, 0xc5ac8c, 'office'],
  [1011, 1, 8, 24, 5, 0xcdad7a, 'flats'],
  [1073, -1, 9, 21, 5, 0xa86955, 'office'],
  [1165, 1, 8, 22, 7, 0xbe976d, 'office'],
  [1207, -1, 10, 24, 4, 0xaaa6a1, 'stairs'],
  [1247, 1, 9, 22, 6, 0xdddcd2, 'flats'],
  [1290, 1, 8, 24, 5, 0xbeb8a7, 'flats'],
  [1510, -1, 11, 22, 5, 0xe0d8ca, 'office'],
  [1660, 1, 13, 28, 7, 0xded7c2, 'flats'],
  [1730, 1, 8, 20, 6, 0xa89488, 'stairs'],
  [1794, -1, 8, 26, 5, 0xd4c6ac, 'flats'],
  [1841, 1, 8, 16, 2, 0xf0eee6, 'office'],
  [1900, -1, 9, 20, 5, 0xa79688, 'flats'],
  [1930, 1, 9, 18, 4, 0xb19583, 'office'],
  [1988, -1, 8, 26, 4, 0xe5e2d7, 'office'],
  [2037, 1, 8, 21, 3, 0xbdb4ac, 'stairs'],
  [2120, -1, 10, 23, 6, 0xc48136, 'flats'],
  [2150, -1, 9, 16, 5, 0xbf8074, 'flats'],
  [2170, 1, 9, 42, 4, 0xa5a6aa, 'office'],
  [2233, -1, 9, 17, 2, 0xd8c49a, 'flats'],
  [2280, 1, 10, 18, 4, 0xe5e4de, 'flats'],
  [2358, 1, 7, 16, 2, 0xeee8df, 'office'],
  [2430, -1, 10, 23, 4, 0xd5d1b0, 'flats'],
  [2502, 1, 9, 19, 4, 0xa6977f, 'flats'],
  [2675, 1, 8, 22, 5, 0xd5c8bc, 'office'],
  [2745, 1, 7, 20, 5, 0xf0e7d7, 'flats'],
  [2840, 1, 8, 18, 6, 0xd7bda7, 'office'],
  [2890, 1, 7, 19, 5, 0xddd1bf, 'flats'],
  [2982, 1, 8, 23, 6, 0xe1dcd0, 'flats'],
  [3065, 1, 8, 20, 5, 0xb6aea3, 'office'],
  [3150, 1, 8, 20, 4, 0xe2e0d7, 'stairs'],
  [3234, 1, 8, 28, 4, 0x934f43, 'office'],
  [3333, 1, 9, 19, 4, 0xe1e2d9, 'office'],
  [3420, -1, 14, 26, 5, 0xa1aeb5, 'flats'],
]

export function buildNearScene(frame: typeof trackFrame, length: number, walls: T.Texture) {
  const scene = new T.Group(),
    cube = new T.BoxGeometry()
  const chunks = new Map<string, { matrix: T.Matrix4; color: number }[]>()
  const steel = 0x535c60,
    white = 0xe6e3d8,
    dark = 0x32373b,
    teal = 0x69adab
  let d = 0,
    f = frame(0)
  function set(m: number) {
    d = m
    f = frame(m)
  }
  function add(c: number, p: T.Vector3, w: number, h: number, l: number, dir: T.Vector3, kind = 'box') {
    const key = Math.floor(d / 150) + kind
    const mat = new T.Matrix4().lookAt(dir, new T.Vector3(), T.Object3D.DEFAULT_UP)
    mat.scale(new T.Vector3(w, h, l)).setPosition(p)
    if (!chunks.has(key)) chunks.set(key, [])
    chunks.get(key)!.push({ matrix: mat, color: c })
  }
  function box(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    kind = 'box',
  ) {
    const dir = f.forward.clone().setY(0).normalize()
    add(c, f.at(x, y).addScaledVector(dir, z), w, h, l, dir, kind)
  }
  function bar(c: number, a: number[], b: number[], size: number) {
    const pt = ([x, y, z]: number[]) => f.at(x, y).addScaledVector(f.forward, z)
    const p = pt(a),
      q = pt(b)
    add(c, p.clone().lerp(q, 0.5), size, size, p.distanceTo(q), q.sub(p))
  }
  function sign(name: string, en: string, no: number, x: number) {
    const canvas = document.createElement('canvas')
    canvas.width = 768
    canvas.height = 192
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#f9f8ee'
    ctx.fillRect(0, 0, 768, 192)
    ctx.fillStyle = '#005aa2'
    ctx.fillRect(0, 119, 768, 73)
    ctx.fillRect(12, 12, 96, 96)
    ctx.fillStyle = 'white'
    ctx.font = 'bold 40px sans-serif'
    ctx.fillText('OH', 28, 55)
    ctx.fillText('0' + no, 34, 99)
    ctx.textAlign = 'center'
    ctx.font = 'bold 45px sans-serif'
    ctx.fillText(en, 395, 172)
    ctx.fillStyle = '#182a38'
    ctx.font = 'bold 76px sans-serif'
    ctx.fillText(name, 422, 93)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    const panel = new T.Mesh(new T.PlaneGeometry(2.55, 0.64), new T.MeshBasicMaterial({ map }))
    panel.position.copy(f.at(x, 4.38))
    panel.lookAt(panel.position.clone().sub(f.forward))
    scene.add(panel)
  }
  // Trackside architecture with separate glazing, slab edges, railings and stair flights.
  for (const [m, side, offset, span, floors, c, style] of blocks) {
    set(m)
    const edge = side < 0 ? -offset : pitch(d) + offset
    const base = d > 2800 ? -4 : -0.3,
      roof = base + floors * 3.2
    const X = (a: number) => edge + side * a
    streetfront(m, span, floors, c, base, X, box, bar)
    if (m < 1000) {
      if (style === 'stairs') {
        const paint = m === 707 ? 0xac2452 : 0x57a9cf
        for (let k = 0; k < floors; k++)
          for (const sign of [-1, 1]) {
            const h = base + k * 3.2 + (sign < 0 ? 0 : 1.6)
            const x = -1.38 + sign * 0.56
            const z0 = sign * 2
            box(paint, X(-1.38), h, z0 + sign * 0.53, 2.44, 0.15, 1.12, 'alloy')
            box(paint, X(-1.38), h + 1, z0 + sign * 1.08, 2.44, 0.05, 0.045, 'alloy')
            for (let j = 0; j <= 10; j++) {
              const z = z0 - sign * 0.4 * j
              if (j < 10) box(paint, X(x), h + j * 0.16, z, 1.13, 0.1, 0.41, 'alloy')
              box(paint, X(x - 0.55), h + 0.5 + j * 0.16, z, 0.032, 1, 0.032, 'alloy')
              box(paint, X(-2.56 + j * 0.235), h + 0.5, z0 + sign * 1.08, 0.032, 1, 0.032, 'alloy')
            }
            for (const dh of [0, 0.56, 1])
              bar(paint, [X(x - 0.55), h + dh, z0], [X(x - 0.55), h + dh + 1.6, -z0], dh ? 0.047 : 0.14)
            box(paint, X(-2.56), h + 1, z0 + sign * 0.53, 0.04, 0.05, 1.1, 'alloy')
          }
      }
      if (m === 628) {
        // Projecting inspection gallery and blue vents at 01:41:24–26.
        box(0x999f9e, X(-0.91), 4.9, 2, 1.84, 0.22, 9, 'concrete')
        for (const h of [5.46, 6.09]) box(steel, X(-1.77), h, 2, 0.045, 0.055, 9, 'alloy')
        for (let j = 0; j <= 30; j++)
          box(steel, X(-1.77), 5.5, j * 0.3 - 2.5, 0.032, 1.17, 0.032, 'alloy')
        for (const z of [-8, -4, 7, 9]) {
          box(0x408bb3, X(-0.32), 3.73, z, 0.61, 0.52, 0.83, 'alloy')
          for (let j = 0; j < 5; j++) box(dark, X(-0.635), 3.57 + j * 0.081, z, 0.04, 0.034, 0.69)
        }
      }
    }
  }
  const place = signalBuilder(scene)
  const signal = (x: number, y: number, z: number, aspect: string, face = -1) =>
    place(f, x, y, z, aspect, face)
  firstKilometre({ signal, set, box, bar, scene, frame })
  for (let m = 175; m < 555; m += 5) {
    set(m)
    if (m >= 125 && m < 555) {
      for (const x of [-9.37, -8.23]) box(0xb7bab7, x, 0.92, 0, 0.075, 0.14, 5.16)
      box(0x625e58, -8.8, 0.46, 0, 3.9, 0.4, 5.25)
      for (let j = 0; j < 8; j++) box(0x837e77, -8.8, 0.73, j * 0.625 - 2.15, 2.14, 0.16, 0.23)
      // A blue-striped commuter consist beside the covered approach at 01:41:40.
      if (m >= 350 && m < 550) {
        if (m === 545) {
          box(0xabaea9, -8.8, 3.31, 2.54, 2.89, 3.2, 0.18, 'alloy')
          box(0x161f24, -8.8, 3.83, 2.66, 2.65, 1.73, 0.11, 'window')
          box(0x2088bb, -8.8, 2.72, 2.65, 2.87, 0.36, 0.12, 'alloy')
          box(0x41494b, -8.8, 1.59, 2.54, 2.41, 0.72, 0.26)
          box(0x252d34, -8.8, 1.58, 2.88, 0.65, 0.36, 0.65, 'alloy')
          for (const s of [-1, 1]) {
            box(steel, -8.8 + s * 0.52, 3.83, 2.75, 0.054, 1.74, 0.07)
            box(white, -8.8 + s * 1.07, 2.25, 2.66, 0.35, 0.16, 0.09, 'lamp')
            bar(dark, [-8.8 + s * 0.87, 3.05, 2.76], [-8.8 + s * 0.35, 3.7, 2.76], 0.04)
          }
        }
        box(0x313236, -8.8, 1.47, 0, 2.46, 1.02, 4.83)
        box(0xc1c4bb, -8.8, 3.35, 0, 2.88, 3.14, 4.99)
        box(0x277094, -7.34, 2.36, 0, 0.06, 0.36, 5)
        box(0x182d36, -7.32, 3.62, -0.77, 0.09, 1.18, 2.65)
        box(0x616b6a, -7.25, 3.62, -0.77, 0.05, 1.18, 0.07)
        box(0x818b8a, -7.33, 3.12, 1.42, 0.09, 2.46, 1.42)
        for (const z of [1.08, 1.77]) box(0x27363d, -7.26, 3.64, z, 0.07, 1.04, 0.48)
      }
    }
  }
  for (const [i, [a, b, name, en, style]] of stops.entries()) {
    if (i < 2) continue
    const island = style === 'island',
      transfer = style === 'transfer',
      terminal = Number(i) === 0
    const tone = style === 'timber' ? 0xb08453 : terminal ? 0xe1c8a0 : 0xc5c7c4
    for (let m = a; m < b; m += 2.5) {
      set(m)
      if (!terminal && (m - a) % 25 === 0) {
        box(steel, pitch(d) / 2, 7.65, 0, pitch(d) + 6, 0.2, 0.18)
        for (const x of [-2.8, pitch(d) + 2.8]) box(steel, x, 4.36, 0, 0.14, 6.65, 0.14)
        for (const x of transfer ? [0, 8.4, 12.6, pitch(d)] : [0, pitch(d)]) {
          bar(steel, [x, 6.1, 0], [x + 0.82, 7.62, 0], 0.065)
        }
      }
      if (transfer || island) {
        box(0xc1c4bb, -2.68, transfer ? 3.3 : 1.2, 0, 0.18, transfer ? 5.9 : 1.77, 2.66)
        box(0x6d777c, -2.53, 1.52, 0, 0.15, 0.12, 2.63)
        const wall = pitch(d) + 2.55
        box(0x68696a, wall, 3.2, 0, 0.24, 5.7, 2.66)
        box(0xb3aca0, wall - 0.13, 4, 0, 0.08, 3.85, 2.6)
        box(0x454545, wall - 0.19, 3.18, 0, 0.13, 0.12, 2.62)
        box(0x535456, wall - 0.18, 3.4, 1.25, 0.12, 5.3, 0.09)
        if (transfer && (m - a) % 20 < 5) {
          box(0x38393a, wall - 0.2, 4.07, 0, 0.12, 2.94, 2.52)
          box((m - a) % 40 < 5 ? 0x56798c : 0xcfcbb8, wall - 0.29, 4.07, 0, 0.08, 2.67, 2.36)
        }
        if (transfer) {
          box(0x8c908e, -2.55, 3.5, 0, 0.14, 5.45, 0.09)
          if ((m - a) % 25 === 5) box(0x257c9c, -2.54, 3.95, 0, 0.06, 2.22, 2.43)
        }
      }
      const sides = island ? [1] : transfer ? [1, -1] : [-1, 1]
      for (const side of sides) {
        const edge = transfer
          ? side < 0
            ? 19.3
            : 1.7
          : side < 0
            ? -1.7
            : island || transfer
              ? 1.7
              : pitch(d) + 1.7
        const width = island ? 6.6 : transfer ? 4.7 : 4.5
        const x = edge + (side * width) / 2
        box(0x545456, x, 0.7, 0, width - 0.3, 2.5, 2.64, 'retaining')
        box(0xb5b4ab, x, 1.89, 0, width, 0.35, 2.64, 'paving')
        box(0xf7cf4f, edge + side * 0.59, 2.082, 0, 0.36, 0.035, 2.59, 'tactile')
        box(0xe7e3d8, edge + side * 0.12, 2.08, 0, 0.2, 0.04, 2.59)
        const covered = style !== 'timber' || m < 1660
        if (!terminal && covered) {
          box(tone, x, 5.97, 0, width + 0.38, 0.22, 2.7)
          box(0x525357, x, 5.8, 0, width + 0.36, 0.16, 0.16)
          box(0xfff8da, edge + side * 0.8, 5.57, 0, 0.13, 0.08, 2.44, 'lamp')
          if ((m - a) % 10 === 0) {
            box(tone, x, 3.94, 0, 0.23, 4, 0.23)
            for (const j of [-1, 1]) bar(tone, [x, 4.7, 0], [x + j * 1.8, 5.82, 0], 0.16)
          }
        }
        if (!island && !terminal && !transfer)
          box(0x979a96, edge + side * width, 2.86, 0, 0.16, 1.65, 2.64)
        if (island || transfer) {
          for (const offset of island ? [0, 6.6] : [0, side * 4.7]) {
            const g = edge + offset + (offset ? -side : side) * 0.24
            box(0xe7e6df, g, 2.78, 0, 0.23, 1.45, 2.58)
            box(0x95a4aa, g - (offset ? -side : side) * 0.13, 3.1, 0, 0.035, 0.64, 1.74)
            box(0xf7f7ed, g, 3.56, 0, 0.36, 0.14, 2.58)
            box(0x2278a6, g - (offset ? -side : side) * 0.14, 2.44, 0, 0.05, 0.09, 2.58)
          }
        }
        if ((m - a) % 55 === 15 && covered) {
          const sx = edge + side * 1.72
          sign(name, en, i + 1, sx)
          for (const j of [-1, 1])
            box(steel, sx + j * 0.92, terminal ? 6.41 : 5.25, 0, 0.038, terminal ? 3.5 : 1.16, 0.038)
        }
      }
    }
  }
  // Overpasses seen at 01:41:20, 01:40:00 and 01:37:50–01:38:10.
  for (const [m, w, c] of [
    [1375, 4, steel],
    [1450, 16, 0x686967],
    [1522, 11, 0xaba598],
    [1575, 7, 0xaaa49c],
    [2815, 14, 0x73ad97],
    [2920, 4, teal],
    [3000, 4, teal],
  ]) {
    set(m)
    box(c, 2, 9, 0, 35, 1.13, w)
    for (const side of [-1, 1]) {
      box(0x96948c, 2 + side * 10, 4, 0, 1.2, 10, w)
      box(c, 2, 10.22, (side * w) / 2, 35, 1.4, 0.17)
      box(0xe3e0d9, 2, 10.97, (side * w) / 2, 35, 0.12, 0.21)
      for (let x = -13; x < 19; x += 1.8) box(c, x, 8.36, 0, 0.32, 0.45, w)
      if (w <= 4) {
        const x = 2 + side * 9
        for (let j = 0; j < 42; j++) box(c, x, 9.5 - j * 0.2, j * 0.32, 2.4, 0.24, 0.34)
        bar(white, [x - 1, 10.6, 0], [x - 1, 2.2, 13.4], 0.1)
      }
    }
  }
  for (const m of crossings) {
    if (m < 1000) continue
    set(m)
    const left = m === 1045 || m === 2565 ? -10.6 : m === 2078 ? -8 : -16.5
    const right = m === 1860 || m === 2388 ? 10.5 : 20.5
    box(0x626467, (right + left) / 2, 0.82, 0, right - left, 0.2, 7.4, 'concrete')
    crossingApproach(box, -3.9, left, -1, 0.92, 3.7)
    crossingApproach(box, 8.1, right, 1, 0.92, 3.7)
    for (const s of [-1, 1]) {
      const x = s < 0 ? -3.4 : 7.6
      box(0xc8c2ac, x, 1, 3 * s, 0.21, 0.18, 5.6)

      for (let j = 0; j < 14; j++)
        box(j % 2 ? 0x242626 : 0xfac639, x, 1.05 + j * 0.28, 3.9 * s, 0.18, 0.29, 0.18)
      for (const j of [-1, 1]) {
        bar(0xffcd37, [x - 0.55, 4.6 + j * 0.55, 3.9 * s], [x + 0.55, 4.6 - j * 0.55, 3.9 * s], 0.14)
        if (j < 0) box(steel, x, 3.8, 3.9 * s, 0.89, 0.08, 0.09)
        signal(x + j * 0.23, 3.8, 3.9 * s - 0.1, 'cross')
      }
    }
  }
  for (let m = 1000; m < length; m += 3) {
    set(m)
    if (inStation(m) || crossing(m)) continue
    const cutting = m > 1310 && m < 1545
    for (const s of [-1, 1]) {
      const x = s < 0 ? -3.25 : pitch(m) + 3.25
      if (cutting) {
        box(0xb1afa7, x + s * 2, 1.5, 0, 1, 7, 3.2, 'stone')
      } else {
        const fence = elevated(m) ? 0x725e53 : 0x626965
        box(fence, x, 1.33, 0, 0.08, 1.9, 0.08)
        for (const h of [0.95, 1.55, 2.18]) box(fence, x, h, 0, 0.06, 0.055, 3.14)
        if (elevated(m)) box(s > 0 ? 0x705b50 : 0x898f91, x, 1.43, 0, 0.1, 1.4, 3.12)
        if (m % 12 === 4) box(0xa7a7a0, x - s * 0.42, 1.14, 0, 0.46, 1.2, 0.72)
      }
    }
  }
  for (const m of [751, 1033, 1270, 1500, 1770, 2102, 2420, 2580, 2850, 3220, 3435]) {
    set(m)
    box(0xa6a39a, -2.46, 0.75, 0, 0.54, 0.68, 0.54, 'concrete')
    box(0x848983, -2.46, 2.94, 0.24, 0.148, 4.33, 0.148, 'post')
    for (const x of [-2.64, -2.28]) box(steel, x, 2.58, 0.5, 0.032, 3.34, 0.032, 'post')
    for (let j = 0; j < 11; j++) box(steel, -2.46, 1 + j * 0.3, 0.5, 0.38, 0.027, 0.03)
    box(steel, -2.46, 3.68, 0.3, 0.7, 0.075, 0.9)
    signal(-2.46, 4.6, 0, 'green')
  }
  const solid = new T.MeshLambertMaterial(),
    light = new T.MeshBasicMaterial()
  const materials = surfaceMaterials()
  materials.renderedWall = facadeMaterial(walls, 'plaster')
  materials.tiledWall = facadeMaterial(walls, 'tile')
  materials.sheetWall = facadeMaterial(walls, 'metal')
  const [paving, tactile, retaining] = platformMaterials()
  Object.assign(materials, { paving, tactile, retaining })
  materials.window = new T.MeshStandardMaterial({
    roughness: 0.15,
    metalness: 0.5,
    envMapIntensity: 1.55,
  })
  materials.alloy = new T.MeshStandardMaterial({ roughness: 0.37, metalness: 0.66 })
  materials.post = new T.MeshStandardMaterial({ roughness: 0.57, metalness: 0.27 })
  const post = new T.CylinderGeometry(0.5, 0.5, 1, 16)
  for (const [name, list] of chunks) {
    const mesh = new T.InstancedMesh(
      name.endsWith('post') ? post : cube,
      name.endsWith('lamp') ? light : (materials[name.replace(/^\d+/, '')] ?? solid),
      list.length,
    )
    list.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, new T.Color(color))
    })
    mesh.castShadow = !name.endsWith('lamp')
    mesh.receiveShadow = mesh.castShadow
    scene.add(mesh)
  }
  return scene
}
