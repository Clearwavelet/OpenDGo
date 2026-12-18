import * as T from 'three'

export type Fleet = Promise<(T.Group | null)[]>
export type Placement = [T.Vector3, T.Quaternion, number]

// GLBs use different units and pivots. Fit by length and anchor the tyres to the road.
export function trafficBatch(group: T.Group, fleet: Fleet, cars: Placement[]) {
  if (!cars.length) return
  void fleet.then((models) => {
    const lengths = [4.38, 4.26, 4.45, 4.46, 4.45]
    models.forEach((source, index) => {
      const poses = cars.filter((c) => Math.abs(c[2]) % models.length === index)
      if (!source || !poses.length) return
      source.updateMatrixWorld(true)
      const bounds = new T.Box3().setFromObject(source)
      const scale = lengths[index] / (bounds.max.z - bounds.min.z)
      const center = bounds.getCenter(new T.Vector3())
      const normalize = new T.Matrix4()
        .makeScale(scale, scale, scale)
        .multiply(new T.Matrix4().makeTranslation(-center.x, -bounds.min.y, -center.z))
      source.traverse((part) => {
        if (!(part instanceof T.Mesh)) return
        const mesh = new T.InstancedMesh(part.geometry, part.material, poses.length)
        poses.forEach(([pos, q], i) =>
          mesh.setMatrixAt(
            i,
            new T.Matrix4()
              .makeRotationFromQuaternion(q)
              .setPosition(pos)
              .multiply(normalize)
              .multiply(part.matrixWorld),
          ),
        )
        mesh.receiveShadow = true
        mesh.name = 'Road vehicles'
        group.add(mesh)
      })
    })
  })
}
