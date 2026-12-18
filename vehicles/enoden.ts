import * as T from 'three'
// Short articulated commuter stock. Origin is the saloon floor.
export function localCar() {
  const g = new T.Group()
  const cream = 0xf3e9ca,
    green = 0x12664f,
    dark = 0x253235
  const parts: [T.Matrix4, number][] = []
  function box(x: number, y: number, z: number, w: number, h: number, l: number, color: number) {
    parts.push([new T.Matrix4().makeScale(w, h, l).setPosition(x, y, z), color])
  }
  box(0, 1.38, 0, 2.48, 2.78, 12.32, cream)
  box(0, 0.23, 0, 2.52, 0.86, 12.36, green)
  box(0, 2.47, 0, 2.52, 0.39, 12.38, green)
  box(0, 2.85, 0, 2.25, 0.24, 12.28, 0xa4a5a0)
  box(0, 3.09, 0, 1.7, 0.3, 3.7, 0xbdbdb7)
  for (const side of [-1, 1]) {
    box(0, -0.5, side * 4.54, 2.1, 0.72, 1.9, dark)
    box(0, 1.63, side * 6.184, 2.24, 1.33, 0.06, dark)
    for (const x of [-0.77, 0.77]) {
      box(x, 0.78, side * 6.204, 0.26, 0.21, 0.06, 0xffedb4)
      box(x, 2.41, side * 6.207, 0.22, 0.15, 0.06, 0xe5dec9)
    }
    box(0, 2.44, side * 6.21, 1.03, 0.27, 0.06, dark)
    for (let i = -4; i <= 4; i++) {
      box(1.25 * side, 1.55, i * 1.28, 0.045, 1.18, 1.13, dark)
      box(1.28 * side, 1.38, i * 1.28, 0.025, 0.035, 1.14, 0x899590)
      if (Math.abs(i) === 3)
        for (const dz of [-0.6, 0, 0.6])
          box(1.28 * side, 1.12, i * 1.28 + dz, 0.025, 2.21, 0.035, 0x999c92)
    }
    box(1.26 * side, 0.81, 0, 0.03, 0.08, 12.3, green)
  }
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshStandardMaterial(), parts.length)
  parts.forEach(([matrix, c], i) => {
    mesh.setMatrixAt(i, matrix)
    mesh.setColorAt(i, new T.Color(c))
  })
  mesh.castShadow = mesh.receiveShadow = true
  g.add(mesh)
  return g
}
