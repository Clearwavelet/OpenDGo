import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { frame } from './TrackBuilder'

// Local +Z points out of the lens. Share one pair of meshes per aspect.
export function signalBuilder(scene: T.Group) {
  const templates = new Map<string, T.Group>()
  const enamel = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.47,
    metalness: 0.46,
    side: T.DoubleSide,
  })
  const lit = new T.MeshBasicMaterial({ vertexColors: true })
  function head(aspect: string) {
    const cached = templates.get(aspect)
    if (cached) return cached
    const parts: T.BufferGeometry[] = [],
      lights: T.BufferGeometry[] = []
    function add(geo: T.BufferGeometry, color: number, x: number, y: number, z: number, brightness = 0) {
      const c = new T.Color(color).multiplyScalar(brightness || 1)
      const attr = new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3)
      for (let i = 0; i < attr.count; i++) attr.setXYZ(i, c.r, c.g, c.b)
      geo.setAttribute('color', attr)
      ;(brightness ? lights : parts).push(geo.translate(x, y, z))
    }
    const disk = (r: number, t: number) => new T.CylinderGeometry(r, r, t, 32).rotateX(Math.PI / 2)
    const single = aspect === 'cross'
    if (!single) {
      add(new T.BoxGeometry(0.55, 0.88, 0.14), 0x17191c, 0, 0, 0)
      for (const s of [-1, 1]) {
        add(disk(0.275, 0.138), 0x17191c, 0, 0.44 * s, 0)
        add(new T.BoxGeometry(0.18, 0.14, 0.28), 0x4e5052, 0, 0.31 * s, -0.17)
      }
    }
    for (const i of single ? [0] : [1, 0, -1]) {
      const y = i * 0.44,
        active = single || i === (aspect === 'green' ? 1 : aspect === 'yellow' ? 0 : -1)
      add(disk(0.21, 0.21), 0x212426, 0, y, 0.045)
      add(new T.TorusGeometry(0.157, 0.019, 8, 32), 0x494c4c, 0, y, 0.157)
      add(new T.TorusGeometry(0.136, 0.01, 6, 32), 0x08090a, 0, y, 0.163)
      const lens = new T.SphereGeometry(0.13, 32, 16).scale(1, 1, 0.32)
      add(
        lens,
        active ? (aspect === 'green' ? 0x13ff76 : aspect === 'yellow' ? 0xffa310 : 0xff3926) : 0x212828,
        0,
        y,
        0.155,
        active ? 2.7 : 0,
      )
      if (active)
        for (let row = -4; row <= 4; row++)
          for (let col = -4; col <= 4; col++) {
            const r = row * row + col * col
            if (r > 18) continue
            add(
              disk(0.006, 0.005),
              aspect === 'green' ? 0xadffce : aspect === 'yellow' ? 0xffdc82 : 0xff9175,
              col * 0.026,
              y + row * 0.026,
              0.158 + 0.042 * Math.sqrt(1 - r / 25),
              1.25,
            )
          }
      // The open lower half exposes the lens from the driver's eye height.
      const hood = new T.CylinderGeometry(
        0.182,
        0.182,
        0.245,
        32,
        1,
        true,
        Math.PI * 0.43,
        Math.PI * 1.14,
      ).rotateX(Math.PI / 2)
      const v = hood.attributes.position
      for (let j = 0; j < v.count; j++)
        if (v.getZ(j) > 0) v.setZ(j, v.getZ(j) + 0.68 * (v.getY(j) - 0.18))
      add(hood, 0x13171a, 0, y, 0.28)
      for (const s of [-1, 1]) add(disk(0.012, 0.016), 0x8a8981, s * 0.192, y, 0.158)
    }
    const obj = new T.Group()
    for (const batch of [parts, lights]) {
      const mesh = new T.Mesh(mergeGeometries(batch), batch === parts ? enamel : lit)
      mesh.castShadow = mesh.receiveShadow = batch === parts
      obj.add(mesh)
      batch.forEach((g) => g.dispose())
    }
    templates.set(aspect, obj)
    return obj
  }
  return (f: ReturnType<typeof frame>, x: number, y: number, z: number, aspect: string, face = -1) => {
    const obj = head(aspect).clone()
    const dir = f.forward.clone().setY(0).normalize()
    obj.position.copy(f.at(x, y)).addScaledVector(dir, z)
    obj.lookAt(obj.position.clone().addScaledVector(dir, face))
    if(aspect==='cross')obj.userData.crossing=true
    scene.add(obj)
  }
}
