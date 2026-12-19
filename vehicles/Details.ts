import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Batch static fittings by surface instead of issuing a draw per rivet.
export function fittings(group: T.Object3D) {
  const batches: T.BufferGeometry[][] = [[], [], [], []]
  function add(g: T.BufferGeometry, c: number, x: number, y: number, z: number, s = 0) {
    const geo = g.index ? g.toNonIndexed() : g
    const col = new T.Color(c),
      a = new Float32Array(geo.attributes.position.count * 3)
    for (let i = 0; i < a.length; i += 3) col.toArray(a, i)
    geo.setAttribute('color', new T.BufferAttribute(a, 3))
    batches[s].push(geo.translate(x, y, z))
  }
  function box(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0,
    s = 0,
    angle = 0,
  ) {
    add(
      (r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d)).rotateZ(angle),
      c,
      x,
      y,
      z,
      s,
    )
  }
  function rod(c: number, a: number[], b: number[], r: number, s = 1) {
    const p = new T.Vector3(...a),
      q = new T.Vector3(...b),
      mid = p.clone().lerp(q, 0.5)
    const geo = new T.CylinderGeometry(r, r, p.distanceTo(q), 10)
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), q.sub(p).normalize()))
    add(geo, c, mid.x, mid.y, mid.z, s)
  }
  function finish() {
    batches.forEach((gs, i) => {
      if (!gs.length) return
      const mat =
        i === 3
          ? new T.MeshBasicMaterial({ vertexColors: true })
          : new T.MeshStandardMaterial({
              vertexColors: true,
              metalness: [0.14, 0.57, 0.25][i],
              roughness: [0.59, 0.32, 0.09][i],
              envMapIntensity: i === 2 ? 1.65 : 1,
            })
      const mesh = new T.Mesh(mergeGeometries(gs), mat)
      mesh.receiveShadow = true
      group.add(mesh)
      gs.forEach((g) => g.dispose())
    })
  }
  return { add, box, rod, finish }
}
export function board(group: T.Group, label: string, y: number, z: number, w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 96
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#101619'
  ctx.fillRect(0, 0, 640, 96)
  ctx.fillStyle = '#ffe6b1'
  ctx.font = 'bold 72px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(label, 320, 74, 598)
  ctx.fillStyle = '#0005'
  for (let i = 0; i < 96; i += 4) ctx.fillRect(0, i, 640, 1)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const sign = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }))
  sign.position.set(0, y, z)
  group.add(sign)
}
export function runningGear(group: T.Group, short: boolean, powered: boolean) {
  const { box, rod, add, finish } = fittings(group)
  const steel = 0x727e83,
    black = 0x22282b
  const y = short ? -0.54 : 0.43,
    x = short ? 1.03 : 1.17
  for (const side of [-1, 1]) {
    const z = side * (short ? 4.53 : 7)
    for (const j of [-1, 1]) {
      const k = z + j * (short ? 0.78 : 1.05)
      for (const sign of [-1, 1]) {
        add(new T.CylinderGeometry(0.37, 0.37, 0.14, 24).rotateZ(Math.PI / 2), black, 0.59 * sign, y, k, 1)
        add(
          new T.CylinderGeometry(0.16, 0.16, 0.13, 20).rotateZ(Math.PI / 2),
          steel,
          x * sign,
          y + 0.05,
          k,
          1,
        )
        box(black, x * sign, y + 0.2, k, 0.15, 0.14, 0.44, 0.03)
      }
    }
    for (const sign of [-1, 1]) {
      box(0x384144, x * sign, y + 0.13, z, 0.14, 0.18, short ? 2.1 : 2.65, 0.05)
      for (let i = 0; i < 4; i++)
        add(new T.CylinderGeometry(0.18, 0.18, 0.045, 12), steel, x * sign, y + 0.2 + i * 0.063, z, 1)
    }
    for (let i = 0; i < 5; i++) box(steel, x * side, y + 0.28, -2.8 + i * 1.37, 0.18, 0.43, 1.1, 0.03, 1)
    for (let i = 0; i < 12; i++) box(black, (x + 0.094) * side, y + 0.26, -3.25 + i * 0.08, 0.01, 0.24, 0.025)
    if (!powered || side < 0) continue
    const roof = short ? 3.23 : 4.14
    for (const t of [-1, 1])
      rod(steel, [t * 0.32, roof - 0.38, side * 3.6], [t * 0.32, roof + 0.42, side * 4.7], 0.032)
    rod(black, [0, roof + 0.42, side * 4.7], [0, roof + 0.96, side * 3.85], 0.036)
    rod(steel, [-0.85, roof + 0.96, side * 3.85], [0.85, roof + 0.96, side * 3.85], 0.031)
  }
  finish()
}
