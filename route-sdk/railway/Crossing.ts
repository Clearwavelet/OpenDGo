import * as T from 'three'
export type Operation = {
  target: number
  dwell: number
  time: number
  sign: number
  lead: number
  size: number
}
type Offset = (m: number, x: number, y: number) => T.Vector3
export function gate(
  scene: T.Scene,
  offset: Offset,
  m: number,
  side: number,
  x: number,
  half: number,
  h: number,
  lens?: (k: number) => T.Vector3,
  flash?: (phase: number) => void,
) {
  const base = new T.Group(),
    arm = new T.Group()
  const z = m - side * half
  base.position.copy(offset(z, x, h))
  const dir = offset(m, x, h).sub(base.position).setY(0).normalize()
  base.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), dir)
  const count = Math.ceil(half * 4),
    step = (2 * half) / count
  const stripes = new T.InstancedMesh(
    new T.BoxGeometry(0.09, 0.1, step + 0.001),
    new T.MeshStandardMaterial(),
    count,
  )
  for (let i = 0; i < count; i++) {
    stripes.setMatrixAt(i, new T.Matrix4().makeTranslation(0, 0, (i + 0.5) * step))
    stripes.setColorAt(i, new T.Color(i % 2 ? 0x232425 : 0xffcc22))
  }
  arm.add(stripes)
  const post = new T.Mesh(new T.BoxGeometry(0.26, 1.1, 0.34), new T.MeshStandardMaterial({ color: 0xda9b24 }))
  post.position.y = -0.4
  base.add(arm, post)
  const lamps = lens
    ? [-1, 1].map((k) => {
        const lamp = new T.Mesh(new T.SphereGeometry(0.115, 10, 6), new T.MeshBasicMaterial())
        lamp.position.copy(lens(k)).sub(base.position).applyQuaternion(base.quaternion.clone().invert())
        base.add(lamp)
        return lamp
      })
    : []
  scene.add(base)
  return (s: number, op?: Operation, opposing?: number) => {
    base.visible = Math.abs(m - s) < 420
    if (!base.visible) return
    const sign = op?.sign ?? 1
    const close = (distance: number, length: number) =>
      Math.min(
        T.MathUtils.smoothstep(distance, -length - 42, -length - 10),
        1 - T.MathUtils.smoothstep(distance, 145, 220),
      )
    const down = Math.max(
      close((m - s) * sign, op?.size ?? 50),
      close((m - (op?.lead ?? Infinity)) * sign, 160),
      opposing == null ? 0 : close((opposing - m) * sign, 52),
    )
    arm.rotation.x = -1.46 * (1 - down)
    flash?.(down > 0 ? Math.floor((op?.time ?? 0) * 2.5) % 2 : -1)
    lamps.forEach((l, i) =>
      l.material.color.setHex(down > 0 && Math.floor((op?.time ?? 0) * 2.5) % 2 === i ? 0xff2414 : 0x431411),
    )
  }
}

// The stopping marker denotes the leading cab. Mirror it by a consist length
// on the return trip so the trailing cab stays clear of the switch.
export function reverseMarker(start: number, end: number, stop: number, size: number) {
  return Math.min(end - size - 32, Math.max(start + 32, stop - size))
}
