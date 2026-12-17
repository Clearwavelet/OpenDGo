import * as T from 'three'
import type { Frame } from './Route'

// Lightweight track for data-only packages that provide a centre line without track meshes.
// Track coordinates are rail-top centres. Gauge measures the clearance between rail heads.
export function basicTrack(scene: T.Scene, frame: Frame, length: number, gauge: number) {
  if (!Number.isFinite(gauge) || gauge <= 0) throw Error('无效的轨距')
  const box = new T.BoxGeometry()
  const up = new T.Vector3(0, 1, 0)
  const dir = new T.Vector3()
  const m = new T.Matrix4()
  function batch(count: number, color: number, metalness = 0) {
    const mesh = new T.InstancedMesh(
      box,
      new T.MeshStandardMaterial({ color, metalness, roughness: metalness ? 0.35 : 0.89 }),
      count,
    )
    mesh.receiveShadow = true
    scene.add(mesh)
    return mesh
  }
  const segments = Math.ceil(length / 2)
  const rails = batch(segments * 2, 0xa5abb0, 0.7),
    bed = batch(segments, 0x514f4c)
  for (let i = 0; i < segments; i++) {
    const a = frame(i * 2),
      b = frame(Math.min(length, (i + 1) * 2))
    const f = frame(Math.min(length, i * 2 + 1))
    const basis = new T.Matrix4().makeBasis(f.right, up, f.forward.clone().negate())
    function beam(mesh: T.InstancedMesh, idx: number, x: number, y: number, w: number, h: number) {
      const start = a.at(x, y),
        end = b.at(x, y)
      const depth = dir.subVectors(end, start).length()
      mesh.setMatrixAt(
        idx,
        m
          .copy(basis)
          .scale(new T.Vector3(w, h, depth + 0.012))
          .setPosition(start.lerp(end, 0.5)),
      )
    }
    beam(bed, i, 0, -0.48, gauge + 2.5, 0.36)
    for (let side = 0; side < 2; side++)
      beam(rails, 2 * i + side, (side - 0.5) * (gauge + 0.066), -0.075, 0.066, 0.15)
  }
  const count = Math.ceil(length / 0.625),
    sleepers = batch(count, 0x999794)
  for (let i = 0; i < count; i++) {
    const f = frame(i * 0.625)
    sleepers.setMatrixAt(
      i,
      m
        .makeBasis(f.right, up, f.forward.clone().negate())
        .scale(new T.Vector3(gauge + 1.1, 0.15, 0.23))
        .setPosition(f.at(0, -0.225)),
    )
  }
}
