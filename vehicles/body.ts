import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { saloon } from './Saloon'
import * as T from 'three'
import { board, fittings, runningGear } from './Details'

export function coach(id: string, head: boolean, destination: string, tail = false) {
  const group = new T.Group(),
    { box, add, rod, finish } = fittings(group)
  const short = id === 'enoden',
    modern = id === '5000',
    w = short ? 1.24 : 1.425,
    l = short ? 6.16 : 9.84
  const paint = short ? 0xf5e9c8 : 0xc3cacf,
    band = short ? 0x145f46 : modern ? 0x099bda : 0x204995
  const dark = 0x191f25,
    trim = 0x677278,
    window = 0x173646,
    white = 0xe8edef
  // Common rail-relative elevations. The articulated stock uses a floor origin.
  box(paint, 0, 1.102, 0, 2 * w, 0.164, 2 * l, 0.053, short ? 0 : 1)
  saloon(group, id, head, w, l)
  const panes: T.BufferGeometry[] = []
  box(0x929b9f, 0, 3.59, 0, 2 * w - 0.12, 0.29, 2 * l - 0.18, 0.14, 1)
  box(0xadb7ba, 0, 3.88, 0, 1.76, 0.34, short ? 3.7 : 5.96, 0.1, 1)
  for (const k of [-1, 1]) {
    for (let i = 0; i < 18; i++) box(dark, k * 0.87, 3.88, (i - 8.5) * 0.088, 0.025, 0.17, 0.046)
    for (const z of [-0.8, 0.8]) {
      add(new T.CylinderGeometry(0.57, 0.57, 0.04, 32), trim, 0, 4.057, z, 1)
      for (let j = -5; j <= 5; j++) box(dark, 0, 4.08, z + j * 0.083, 0.74, 0.012, 0.026)
    }
    for (const y of [1.08, 3.39]) box(trim, k * w, y, 0, 0.035, 0.036, l * 2 - 0.24, 0, 1)
    box(band, k * (w + 0.034), short ? 1.32 : 1.66, 0, 0.023, short ? 0.62 : 0.205, 2 * l - 0.12)
    box(
      short ? band : 0x193f77,
      k * (w + 0.034),
      short ? 3.39 : modern ? 1.49 : 3.36,
      0,
      0.022,
      short ? 0.33 : 0.066,
      2 * l - 0.12,
    )
    const openings: [number, number][] = []
    const wall = (a: number, b: number, y: number, h: number) =>
      box(paint, k * (w - 0.022), y, (a + b) / 2, 0.052, h, b - a, 0, short ? 0 : 1)
    wall(-l, l, 1.536, 0.904)
    wall(-l, l, 3.326, 0.36)
    function pane(z: number, b: number, door = false) {
      const y = door ? 2.58 : 2.567,
        h = door ? 0.97 : 1.158
      openings.push([z - b / 2, z + b / 2])
      if (door) {
        wall(z - b / 2, z + b / 2, 2.0415, 0.107)
        wall(z - b / 2, z + b / 2, 3.1055, 0.081)
      }
      for (const j of [-1, 1]) {
        box(dark, k * (w + 0.007), y, z + j * (b / 2 + 0.019), 0.103, h + 0.078, 0.038)
        box(dark, k * (w + 0.007), y + j * (h / 2 + 0.019), z, 0.103, 0.038, b)
      }
      panes.push(new T.PlaneGeometry(b, h).rotateY((k * Math.PI) / 2).translate(k * (w + 0.018), y, z))
      box(trim, k * (w + 0.087), y - 0.48, z, 0.019, 0.025, b, 0, 1)
      if (short && !door) box(trim, k * (w + 0.086), y - 0.16, z, 0.023, 0.043, b, 0, 1)
    }
    for (const z of short ? [-3.72, 3.72] : [-7, -2.33, 2.33, 7]) {
      for (const j of [-1, 1]) {
        box(trim, k * (w + 0.014), 2.17, z + j * 0.735, 0.044, 2.21, 0.033)
        box(paint, k * (w + 0.026), 1.57, z + j * 0.354, 0.021, 0.931, 0.685, 0, 1)
        box(paint, k * (w + 0.026), 3.167, z + j * 0.354, 0.021, 0.145, 0.685, 0, 1)
        pane(z + j * 0.354, 0.47, true)
      }
      box(white, k * (w + 0.03), 3.3, z, 0.08, 0.038, 1.63, 0, 1)
      box(dark, k * (w + 0.02), 1.039, z, 0.16, 0.06, 1.52)
    }
    for (const z of short ? [-2.16, -1.08, 0, 1.08, 2.16] : [-5.38, -3.94, -0.72, 0.72, 3.94, 5.38])
      pane(z, short ? 0.91 : 1.31)
    for (const j of [-1, 1]) {
      const crew = head && j === 1
      const z = (l - (short ? 0.94 : 1.1)) * j
      if (crew) {
        for (const s of [-1, 1]) box(trim, k * (w + 0.02), 2.2, z + s * 0.393, 0.028, 2.19, 0.023)
        rod(trim, [k * (w + 0.1), 1.78, z - 0.43], [k * (w + 0.1), 2.27, z - 0.43], 0.024)
      }
      pane(z, crew ? 0.55 : short ? 0.71 : 1.42, crew)
    }
    let cursor = -l
    for (const [a, b] of openings.sort(([a], [b]) => a - b)) {
      if (a > cursor) wall(cursor, a, 2.567, 1.158)
      cursor = b
    }
    wall(cursor, l, 2.567, 1.158)
    box(dark, 0, 0.66, k * (l - 1.92), 1.83, 0.42, 2.17, 0.065)
  }
  box(0x434f54, 0, 0.74, 0, 2, 0.45, short ? 6 : 10)
  if (head && modern) {
    // Continuous curved front. Each section is height, half-width, centre depth.
    type Section = [number, number, number]
    function skin(rows: Section[], color: number, surface: number) {
      const pts: number[] = [],
        uv: number[] = [],
        index: number[] = []
      rows.forEach(([y, width, z], j) => {
        for (let i = 0; i <= 32; i++) {
          const t = i / 16 - 1,
            x = t * width,
            n = pts.length / 3
          pts.push(x, y - t * t * 0.065, l + z - 0.105 * x * x)
          uv.push(i / 32, j / (rows.length - 1))
          if (i && j) index.push(n - 34, n - 33, n, n - 34, n, n - 1)
        }
      })
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
      geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      geo.setIndex(index)
      geo.computeVertexNormals()
      add(geo, color, 0, 0, 0, surface)
    }
    box(0xcdd2d5, 0, 2.34, l - 0.15, 2.839, 2.56, 0.416, 0.189, 1)
    skin(
      [
        [0.99, 1.29, 0.275],
        [1.46, 1.413, 0.347],
        [2.6, 1.417, 0.314],
        [3.32, 1.393, 0.252],
        [3.55, 1.29, 0.23],
        [3.68, 1.02, 0.189],
      ],
      0xcdd3d7,
      1,
    )
    skin(
      [
        [1.43, 0.915, 0.363],
        [1.51, 1.002, 0.361],
        [3.25, 1.266, 0.282],
        [3.47, 1.271, 0.265],
        [3.61, 1.169, 0.246],
        [3.7, 1.019, 0.218],
      ],
      0x162131,
      2,
    )
    skin(
      [
        [2.155, 1.047, 0.355],
        [3.19, 1.175, 0.301],
        [3.29, 1.12, 0.29],
        [3.36, 0.835, 0.28],
      ],
      0x526778,
      1,
    )
    skin(
      [
        [2.18, 1.023, 0.36],
        [3.181, 1.148, 0.307],
        [3.266, 1.11, 0.3],
        [3.335, 0.807, 0.29],
      ],
      0x153449,
      2,
    )
    skin(
      [
        [2.259, 1.014, 0.36],
        [2.305, 1.021, 0.36],
      ],
      0x244252,
      2,
    )
    skin(
      [
        [0.984, 1.32, 0.279],
        [1.37, 1.402, 0.36],
        [1.46, 1.414, 0.356],
      ],
      0x757c80,
      1,
    )
    const z = l + 0.373
    for (const k of [-1, 1]) {
      box(0xb8bec3, k * 1.039, 0.736, l + 0.054, 0.546, 0.602, 0.448, 0.105, 1)
      box(0x363d45, k * 0.546, 0.95, l + 0.106, 0.17, 0.23, 0.247, 0.022, 1)
      box(0x0c1421, k * 0.838, 1.499, z - 0.068, 0.243, 0.123, 0.052, 0.025)
      for (const j of [-1, 1])
        add(
          new T.CylinderGeometry(0.026, 0.026, 0.045, 16).rotateX(Math.PI / 2),
          tail ? 0xdd2423 : 0xfff8da,
          k * 0.835 + j * 0.041,
          1.503,
          z - 0.033,
          3,
        )
      rod(0x15191d, [0.62 + k * 0.031, 1.989, z - 0.029], [0.16 + k * 0.031, 2.348, z + 0.013], 0.012)
      rod(0x15191d, [-0.874 + k * 0.025, 1.996, z - 0.063], [-1.044 + k * 0.025, 2.716, z - 0.107], 0.012)
    }
    for (let i = -8; i <= 8; i++) {
      const x = i * 0.081
      box(tail ? 0x671921 : 0xd8eaff, x, 1.518 + 0.049 * x * x, z - 0.101 * x * x, 0.083, 0.049, 0.025, 0, 3)
    }
    box(0xafb7be, 0, 0.516, l + 0.122, 2.138, 0.199, 0.289, 0.061, 1)
    box(dark, 0, 0.82, l + 0.141, 1.515, 0.29, 0.204)
    box(0x766e62, 0, 0.894, l + 0.296, 0.42, 0.213, 0.293, 0.021, 1)
    box(0x24272b, 0, 0.889, l + 0.453, 0.222, 0.13, 0.042, 0.01)
    for (let i = 0; i < 9; i++) {
      const x = 0.54 + i * 0.057
      box(band, x, 1.78, z - 0.104 * x * x, 0.059, 0.128, 0.02)
      box(0x3160a8, x, 1.885, z - 0.104 * x * x, 0.059, 0.039, 0.02)
    }
    board(group, destination, 3.174, l + 0.318, 1.114, 0.201)
  } else if (head) {
    const z = l + 0.08
    box(paint, 0, 2.25, l - 0.12, 2 * w, 0.01 + 2.69, 0.42, 0.2)
    if (short) {
      box(band, 0, 1.386, z + 0.02, 2.38, 0.394, 0.134, 0.044)
      box(band, 0, 3.544, z - 0.015, 2.32, 0.169, 0.166, 0.078)
      box(0x989990, 0, 1.068, z + 0.044, 2.32, 0.121, 0.154, 0.041, 1)
    }
    box(dark, 0, 2.696, z, 2 * w - 0.12, 1.71, 0.19, 0.093, 2)
    for (const k of [-1, 1]) {
      const x = k * (short ? 0.59 : 0.83)
      box(window, x, 2.606, z + 0.088, short ? 1.173 : 0.83, 1.09, 0.065, 0.032, 2)
      rod(dark, [x - 0.29, 2.04, z + 0.143], [x + 0.15, 2.58, z + 0.145], 0.018)
      rod(trim, [x - 0.14, 2.55, z + 0.153], [x + 0.34, 2.63, z + 0.153], 0.018)
      box(short ? paint : band, k * w * 0.46, 1.735, z + 0.033, w * 0.96, 0.199, 0.074)
      box(dark, k * (w - 0.36), 1.407, z + 0.078, 0.414, 0.239, 0.116, 0.056)
      for (const j of [-1, 1])
        add(
          new T.CylinderGeometry(0.073, 0.073, 0.045, 20).rotateX(Math.PI / 2),
          tail ? 0xfc3924 : 0xfff7cf,
          k * (w - 0.36) + j * 0.09,
          1.404,
          z + 0.143,
          3,
        )
      box(trim, k * 0.82, 0.91, z, 1.009, 0.436, 0.18, 0.074, 1)
      for (let i = 0; i < 3; i++) box(dark, k * 0.85, 0.825 + i * 0.076, z + 0.098, 0.58, 0.034, 0.024)
      rod(dark, [k * 0.24, 1.11, z + 0.12], [k * 0.36, 0.79, z + 0.174], 0.039)
    }
    if (!short) {
      box(paint, 0, 2.28, z + 0.096, 0.752, 2.22, 0.073, 0.034)
      box(window, 0, 2.61, z + 0.14, 0.607, 1.055, 0.033, 0.016, 2)
      box(paint, 0, 1.581, z + 0.15, 0.74, 0.79, 0.06, 0.025)
      box(band, 0, 1.73, z + 0.19, 0.745, 0.19, 0.018)
    }
    box(dark, 0, 0.943, z + 0.12, 0.44, 0.253, 0.39, 0.035)
    box(trim, 0, 0.952, z + 0.31, 0.292, 0.175, 0.07, 0.025, 1)
    board(group, destination, 3.339, z + 0.17, short ? 0.925 : 1.73, 0.232)
  } else for (const j of [-1, 1]) box(dark, 0, 2.19, j * l, 0.994, 2.26, 0.23, 0.065)
  const glass = new T.Mesh(
    mergeGeometries(panes),
    new T.MeshStandardMaterial({
      color: 0x598696,
      metalness: 0.34,
      roughness: 0.105,
      transparent: true,
      opacity: 0.28,
      side: T.DoubleSide,
      depthWrite: false,
      envMapIntensity: 1.3,
    }),
  )
  glass.material.forceSinglePass = true
  group.add(glass)
  finish()
  if (short) group.children.forEach((c) => (c.position.y -= 0.93))
  runningGear(group, short, !head)
  return group
}
