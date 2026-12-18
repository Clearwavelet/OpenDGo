import { facadeMaterial } from './Facade'
import * as T from 'three'

type Frame = (m: number) => { at: (x: number, y: number) => T.Vector3; right: T.Vector3 }
type Site = {
  frame: string
  priority: string
  form: string
  m: number
  x: number
  base: number
  width: number
  depth: number
  height: number
  floors: number
  wall: number
  accent: number
  text: string
  badge?: string
}
const ivory = 0xe2e1da,
  carbon = 0x343c40,
  metal = 0x909799
const glazing = [0x394b56, 0x586971, 0x344858, 0x7a8888, 0x4d646c]
const up = new T.Vector3(0, 1, 0)

// Each site has a ground-centred frame, with +Z facing the railway.
export function landmarks(
  scene: T.Scene,
  frame: Frame,
  sites: Site[],
  screens: number[][],
  outer: (m: number) => number,
  walls?: T.Texture,
) {
  const cube = new T.BoxGeometry()
  const paints = [
    new T.MeshStandardMaterial({ roughness: 0.84 }),
    new T.MeshStandardMaterial({ roughness: 0.24, metalness: 0.46 }),
    new T.MeshStandardMaterial({
      roughness: 0.27,
      metalness: 0.16,
      transparent: true,
      opacity: 0.69,
      depthWrite: false,
    }),
  ]
  if (walls) paints.push(facadeMaterial(walls, 'concrete'), facadeMaterial(walls, 'tile'))
  function batch(group: T.Group) {
    const rows = paints.map(() => [] as [T.Matrix4, number][])
    function part(
      c: number,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      mat = 0,
      yaw = 0,
      roll = 0,
    ) {
      const q = new T.Quaternion().setFromEuler(new T.Euler(0, yaw, roll, 'YXZ'))
      rows[mat].push([new T.Matrix4().compose(new T.Vector3(x, y, z), q, new T.Vector3(w, h, d)), c])
    }
    function finish() {
      rows.forEach((items, i) => {
        if (!items.length) return
        const mesh = new T.InstancedMesh(cube, paints[i], items.length)
        items.forEach(([m, c], k) => {
          mesh.setMatrixAt(k, m)
          mesh.setColorAt(k, new T.Color(c))
        })
        mesh.receiveShadow = true
        mesh.castShadow = i === 0 || i >= 3
        group.add(mesh)
      })
    }
    return { part, finish }
  }
  function build(s: Site) {
    const group = new T.Group(),
      f = frame(s.m)
    group.name = s.frame
    group.userData = { priority: s.priority, chainage: s.m }
    group.position.copy(f.at(s.x, s.base))
    const normal = f.right.clone().multiplyScalar(-Math.sign(s.x))
    group.rotation.y = Math.atan2(normal.x, normal.z)
    const { width: W, height: H, depth: D, floors: N, form, accent, wall } = s
    const { part, finish } = batch(group)
    const step = H / N,
      front = D / 2,
      end = W / 2
    const arcade = form === 'arcade',
      hall = form === 'hall',
      glass = form === 'curtain'
    const shop = form === 'shops',
      sign = form === 'billboard',
      stairs = form === 'stairs'
    const terrace = form === 'terrace',
      tower = form === 'tower',
      offset = form === 'offset'
    const balcony = terrace || tower || offset || stairs || form === 'slab'
    const relief = balcony ? 1.45 : arcade ? 2 : 0.24
    // Split front panels from the mass to leave real recesses under balconies.
    part(0x777670, 0, -0.78, 0, W, 1.6, D)
    for (let l = 0; l < N; l++) {
      const setback = terrace ? Math.max(0, l - N + 6) * 4.1 : 0
      const w = W - setback,
        center = setback * 0.5,
        y = l * step
      const face = front - relief
      part(wall, center, y + step / 2, -relief / 2, w, step, D - relief, walls ? (balcony ? 4 : 3) : 0)
      const bays = Math.max(2, Math.round(w / (glass ? 1.44 : shop ? 4.6 : hall ? 6 : 3.55))),
        bay = w / bays
      part(
        terrace || tower || offset || form === 'slab' ? ivory : wall,
        center,
        y + 0.07,
        0,
        w + 0.17,
        0.18,
        D + 0.23,
      )
      for (let i = 0; i < bays; i++) {
        const x = center - w / 2 + bay * (i + 0.5)
        const pane = glass ? accent : glazing[(i * 11 + l * 7) % 5]
        const win = glass ? step - 0.08 : balcony ? step * 0.72 : step * 0.55
        const opening = glass ? bay - 0.03 : balcony ? bay * 0.74 : bay * 0.84
        if (!hall || l === 0) {
          part(pane, x, y + step * 0.5, face + 0.04, opening, win, 0.08, 1)
          part(carbon, x, y + step * 0.5, face + 0.09, 0.055, win, 0.052)
          if (glass) part(carbon, x - bay / 2, y + step * 0.5, face + 0.1, 0.086, step, 0.1)
          else part(metal, x, y + (step - win) / 2, face + 0.12, opening + 0.12, 0.087, 0.19)
        }
        if (balcony) {
          const z = front - (offset && (i + l) % 2 ? 0.58 : 0.04)
          const solid = terrace || stairs
          part(
            solid ? accent : offset && i % 3 === 0 ? 0x8ab4a9 : accent,
            x,
            y + 0.62,
            z,
            bay - 0.065,
            0.94,
            0.095,
            solid ? 0 : 2,
          )
          part(solid ? ivory : carbon, x, y + 1.12, z, bay, 0.067, 0.107)
          part(
            offset ? carbon : ivory,
            x - bay / 2,
            y + step / 2,
            front - 0.63,
            offset ? 0.2 : 0.098,
            step,
            1.49,
          )
          if (offset) {
            part(ivory, x - bay / 2, y + step / 2, front + 0.06, 0.21, step, 0.38)
            for (const t of [-0.35, -0.18, 0, 0.18, 0.35])
              part(0x64867f, x + bay * t, y + 0.62, z + 0.07, 0.038, 0.97, 0.063)
            part(0xa5aca4, x + bay * 0.27, y + 0.38, front - 0.75, 0.78, 0.55, 0.34)
            part(0x4b5454, x + bay * 0.27, y + 0.38, front - 0.56, 0.56, 0.36, 0.05)
          }
          if (!solid) part(metal, x, y + 0.62, z + 0.06, 0.045, 0.98, 0.049)
          if (stairs && i % 2 === 0)
            for (let q = -3; q <= 3; q++)
              part(carbon, x + q * 0.37, y + 0.73, z + 0.06, 0.035, 0.72, 0.035)
        }
        if (shop && l < 2) {
          part(i % 3 === 0 ? accent : ivory, x, y + step * 0.76, front + 0.42, bay - 0.08, 0.61, 1.37)
          part(0x9a9b96, x - bay / 2, y + step * 0.45, front, 0.18, step * 0.9, 0.35)
          if (i % 2 === 0)
            part(i === 0 ? 0xc75548 : accent, x, y + step * 0.97, front + 0.95, 0.18, 3.2, 1.15)
        }
        if (arcade) {
          const z = front - 1.21 + 1.28 * Math.cos((x / W) * Math.PI)
          part(ivory, x - bay / 2, y + step / 2, z, 0.32, step, 0.34)
          part(0xaaa290, x, y + 0.25, z, bay + 0.03, 0.44, 0.5)
          if (l === N - 1 || l === N - 2) {
            for (let q = -7; q <= 7; q++) {
              const t = (q * Math.PI) / 15
              part(
                ivory,
                x + Math.sin(t) * bay * 0.56,
                y + 2.21 + Math.cos(t) * 1.83,
                z,
                0.47,
                0.2,
                0.39,
                0,
                0,
                -t,
              )
            }
          }
        }
      }
      // Train approaches see the end elevations before the front.
      for (const side of [-1, 1]) {
        const x = center + side * (w / 2 + 0.04)
        const n = Math.max(2, Math.round((D - relief) / 3.45)),
          b = (D - relief) / n
        for (let j = 0; j < n; j++) {
          const z = -front + (j + 0.5) * b
          if ((stairs && side === 1) || (hall && l > 0)) continue
          part(
            glass ? accent : glazing[(j + l) % 5],
            x,
            y + step * 0.52,
            z,
            0.09,
            step * (glass ? 0.97 : terrace ? 0.31 : 0.49),
            b * (glass ? 0.98 : 0.63),
            1,
          )
          if (terrace) {
            part(ivory, x + side * 0.22, y + 0.96, z, 0.51, 0.16, b)
            part(0x786f63, x + side * 0.28, y + 1.36, z, 0.065, 0.062, b)
            part(metal, x + side * 0.28, y + 1.13, z, 0.052, 0.51, 0.045)
          }
          part(metal, x + side * 0.065, y + step * 0.52, z, 0.07, step * 0.51, 0.052)
        }
        part(ivory, x, y + 0.14, -relief / 2, 0.19, 0.21, D - relief)
      }
      if (stairs || arcade) {
        const sign = l % 2 === 0 ? 1 : -1
        const x = end + 1.16
        for (let n = 0; n < 18; n++)
          part(metal, x, y + (step * (n + 0.5)) / 18, (n - 8.5) * 0.31 * sign, 2, 0.14, 0.35)
        part(0x5e6261, x, y, -sign * 3.31, 2.15, 0.2, 1.18)
        for (const h of [0.08, 1.05])
          part(
            carbon,
            x + 0.94,
            y + step / 2 + h,
            0,
            Math.hypot(step, 5.6),
            0.082,
            0.08,
            0,
            -Math.PI / 2,
            Math.atan2(step * sign, 5.6),
          )
      }
    }
    const topInset = terrace ? 20.5 : 0
    part(metal, topInset / 2, H + 0.12, 0, W + 0.29 - topInset, 0.26, D + 0.25)
    if (hall) {
      for (let k = 0; k < 22; k++) {
        const dx = ((k - 10.5) * W) / 22
        part(0x79939a, dx, H * 0.59, front + 0.01, W / 22 - 0.1, 2.26, 0.13, 1)
        part(ivory, dx, H * 0.59, front + 0.12, W / 22, 0.074, 0.09)
      }
      for (const y of [H * 0.59 - 1.22, H * 0.59 + 1.22, H - 0.8])
        part(metal, 0, y, front + 0.07, W, 0.19, 0.24)
    }
    if (tower)
      for (const side of [-1, 1]) {
        part(ivory, side * (end - 0.36), H * 0.5, front, 0.89, H, 0.82)
        part(0xbdbeb9, side * end, H * 0.54, -front * 0.32, 0.68, H * 0.92, 4.9)
      }
    if (terrace)
      for (let i = 0; i < 5; i++) {
        const dx = -end + i * 4.1 + 2.06,
          dy = (N - 5 + i) * step
        part(0x9a927f, dx, dy + 0.31, front - 2.1, 3.54, 0.63, 1.2)
        for (let k = 0; k < 5; k++)
          part(0x597044, dx + (k - 2) * 0.64, dy + 0.71, front - 2.1, 0.75, 0.34 + 0.32 * (k % 2), 0.8)
      }
    if (hall || arcade) {
      for (let i = 0; i < 24; i++) {
        const t = ((i + 0.5) * Math.PI) / 24
        part(
          i % 2 ? 0xbfc6c6 : 0xadb6b7,
          end * Math.cos(t),
          H + 0.16 + 2.18 * Math.sin(t),
          0,
          (Math.hypot(end * Math.sin(t), 2.18 * Math.cos(t)) * Math.PI) / 24 + 0.14,
          0.22,
          D + 0.47,
          0,
          0,
          Math.atan2(-2.18 * Math.cos(t), end * Math.sin(t)),
        )
      }
      part(wall, 0, H + 0.82, front - 0.14, W * 0.8, 1.44, 0.29)
    } else {
      part(wall, end * 0.3, H + 1, -1, Math.min(W * 0.35, 10), 2.04, Math.min(D * 0.5, 8))
      part(
        metal,
        end * 0.3,
        H + 2.05,
        -1,
        Math.min(W * 0.35, 10) + 0.24,
        0.17,
        Math.min(D * 0.5, 8) + 0.24,
      )
    }
    if (s.text) {
      const width = sign ? W * 0.93 : shop ? W * 0.43 : W * 0.48,
        height = sign ? 4.25 : shop ? 1.1 : 3.1
      const y = sign ? H + height * 0.5 + 0.51 : shop ? step * 1.74 : H - 3
      const canvas = document.createElement('canvas')
      canvas.width = 1536
      canvas.height = 208
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = shop ? '#24619a' : '#f3f0e9'
      ctx.fillRect(0, 0, 1536, 208)
      ctx.fillStyle = shop ? '#ffffff' : sign ? '#27323a' : '#b12645'
      ctx.font = 'bold 146px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(s.text, 768, 153, 1130)
      if (sign) {
        ctx.fillStyle = '#bb2129'
        ctx.fillRect(1310, 0, 226, 208)
        ctx.fillStyle = '#f5db68'
        for (const y of [53, 108, 159]) ctx.fillRect(1330, y, 185, 13)
        ctx.fillStyle = '#bb2129'
        ctx.font = 'bold 102px sans-serif'
        ctx.fillText(s.badge ?? '', 102, 142, 183)
      }
      const map = new T.CanvasTexture(canvas)
      map.colorSpace = T.SRGBColorSpace
      map.anisotropy = 4
      const board = new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshStandardMaterial({ map }))
      board.position.set(0, y, front + (shop ? 1.18 : 0.36))
      group.add(board)
      part(metal, 0, y, front + (shop ? 1 : 0.16), width + 0.18, height + 0.2, 0.31)
      if (sign)
        for (const x of [-0.38, 0, 0.38])
          part(carbon, x * width, H + 0.48, front - 0.07, 0.15, 1.2, 0.29)
    }
    finish()
    return group
  }
  const entries = sites.map((s) => ({ m: s.m, obj: build(s) }))
  for (const [a, b, side, h, clear] of screens) {
    const group = new T.Group(),
      { part, finish } = batch(group)
    const n = Math.ceil((b - a) / 3)
    for (let i = 0; i < n; i++) {
      const point = (m: number) => frame(m).at(side < 0 ? -2.96 : outer(m) + 2.96, 0.62)
      const p = point(a + ((b - a) * i) / n),
        q = point(a + ((b - a) * (i + 1)) / n),
        v = q.clone().sub(p)
      const mid = p.clone().lerp(q, 0.5),
        yaw = Math.atan2(v.x, v.z)
      const panel = (c: number, y: number, t: number, ht: number, mat = 0) =>
        part(c, mid.x, mid.y + y, mid.z, t, ht, v.length() + 0.015, mat, yaw)
      panel(0x867f76, h / 2, 0.135, h)
      if (clear) panel(0x92afb5, h + clear / 2, 0.067, clear, 2)
      for (let k = 0; k < h; k += 0.48) panel(0xaca59c, k, 0.179, 0.038)
      panel(metal, h + clear, 0.21, 0.105)
      part(0x555a5a, p.x, p.y + (h + clear) / 2, p.z, 0.23, h + clear, 0.14, 0, yaw)
    }
    finish()
    entries.push({ m: (a + b) / 2, obj: group })
  }
  for (const e of entries) scene.add(e.obj)
  return (m: number) => {
    for (const e of entries) e.obj.visible = Math.abs(e.m - m) < 850
  }
}
