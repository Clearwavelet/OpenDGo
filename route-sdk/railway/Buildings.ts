import type { WindowBatch } from './Windows'
import * as T from 'three'
const trim = [
  0xd3cbc0, 0xc2b8aa, 0xe0dfd7, 0xa3816c, 0x929a99, 0xe5e1d9, 0xbfb09b, 0xb8bbb5, 0xcfae83, 0x805d52,
  0x757879, 0xe6e4db,
]
const glass = [0x38505d, 0x53646b, 0x788485, 0x344553, 0x53717a]
// Vertical wall triangles have a horizontal lower edge. Fit storeys to its span
// and height, ignoring gables, small parapets and remote walls.
export function dressWalls(
  mesh: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>,
  route: T.Vector3[],
  panes: T.Matrix4[],
  ledges: T.Matrix4[],
  colors: T.Color[],
  trimColors: T.Color[],
  onWindow?: (triangle: number) => void,
  glazing?: WindowBatch,
  exterior?: T.MeshStandardMaterial,
) {
  const g = mesh.geometry,
    p = g.attributes.position,
    idx = g.index!
  const a = new T.Vector3(),
    b = a.clone(),
    c = a.clone(),
    axis = a.clone(),
    normal = a.clone(),
    mid = a.clone()
  // Optional per-triangle parameters from the local PLATEAU batch job.
  type Facade = [number, string, number, number, number[], string]
  const profiles: Record<number, Facade> = g.userData.facades ?? {}
  const districts: {
    palette: number[]
    accent: number
    shop: number
    balcony: number
    ribbon: number
  }[] = g.userData.districts ?? []
  const styles: [number, string, number, number][] = g.userData.styles ?? []
  let cursor = 0
  const uv = new T.BufferAttribute(new Float32Array(p.count * 2), 2)
  const layer = new T.BufferAttribute(new Float32Array(p.count * 2), 2)
  const finish = new T.BufferAttribute(new Float32Array(p.count), 1)
  const tint = new T.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3)
  const shade = new T.Color(),
    up = new T.Vector3(0, 1, 0)
  // Join wall edges at common plan vertices, so adjacent faces inherit a
  // consistent storey height, palette and sill detail even across UV seams.
  const parent = new Map<number, number>()
  const key = (i: number) => Math.round(p.getX(i) * 100) * 1e6 + Math.round(p.getZ(i) * 100)
  function root(id: number) {
    let r = id
    while (parent.has(r)) r = parent.get(r)!
    if (id !== r) parent.set(id, r)
    return r
  }
  for (let i = 0; i < idx.count; i += 3) {
    const a = root(key(idx.getX(i)))
    for (let j = 1; j < 3; j++) {
      const b = root(key(idx.getX(i + j))),
        r = root(a)
      if (r !== b) parent.set(Math.max(r, b), Math.min(r, b))
    }
  }
  for (let i = 0; i < idx.count; i += 3) {
    const ids = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)]
    // Sloped eaves may leave one triangle without a horizontal edge. Shade
    // those faces too, but never fit a row of windows along a diagonal.
    let horizontal = false
    for (let k = 0; k < 6; k++) {
      a.fromBufferAttribute(p, ids[k % 3])
      b.fromBufferAttribute(p, ids[(k + 1) % 3])
      c.fromBufferAttribute(p, ids[(k + 2) % 3])
      horizontal = Math.abs(a.y - b.y) <= 0.18
      if (k < 3 && !horizontal) continue
      axis.subVectors(b, a).setY(0)
      const w = axis.length(),
        h = c.y - a.y
      if (w < 0.1) continue
      // Both triangles share the same horizontal span, including the upper edge.
      mid.lerpVectors(a, b, 0.5)
      const id = root(key(ids[0]))
      const seed = Math.abs(Math.imul(id ^ (id >>> 16), 0x45d9f3b))
      const profile = profiles[i / 3]
      while (cursor < styles.length && i / 3 >= styles[cursor][0]) cursor++
      const zone = districts[styles[cursor]?.[3]]
      const usage = styles[cursor]?.[1]
      const palette = zone?.palette ?? trim
      const draw = (seed % 997) / 997
      const layout = profile?.[1]
      const material = profile?.[5]
      const coat =
        material === 'tile'
          ? 1
          : material === 'metal'
            ? 2
            : material === 'glass'
              ? 3
              : material === 'paint'
                ? 4
                : material === 'concrete'
                  ? 0
                  : usage === 'apartment'
                    ? 1
                    : usage === 'industrial'
                      ? 2
                      : usage === 'house'
                        ? 4
                        : 0
      if (exterior) {
        const dir = (Math.abs(axis.x) > Math.abs(axis.z) ? axis.x : axis.z) < 0 ? -1 : 1
        const type =
          coat === 1
            ? 2
            : coat === 2
              ? 5
              : coat === 4
                ? material !== 'paint' && usage === 'house'
                  ? seed % 7 === 0
                    ? 4
                    : 1
                  : 0
                : coat === 3
                  ? -1
                  : 3
        for (const vertex of ids) {
          const u = ((axis.x * p.getX(vertex) + axis.z * p.getZ(vertex)) * dir) / w
          uv.setXY(vertex, u, p.getY(vertex) - Math.min(a.y, b.y, c.y))
          layer.setXY(vertex, type, draw)
        }
      }
      for (const vertex of ids) finish.setX(vertex, coat)
      const wall = profile && profile[0] >= 0 ? profile[0] : palette[(seed >>> 7) % palette.length]
      shade.setHex(wall)
      for (const id of ids) tint.setXYZ(id, shade.r, shade.g, shade.b)
      if (!horizontal || w < 1.6 || h < 2.45) break
      axis.normalize()
      normal.crossVectors(axis, up)
      if (Math.abs(normal.dot(c) - normal.dot(a)) > 0.12) break
      let near = Infinity,
        side = 1
      for (const r of route) {
        const x = r.x - mid.x,
          z = r.z - mid.z,
          dist = x * x + z * z
        if (dist < near) {
          near = dist
          side = Math.sign(normal.x * x + normal.z * z) || 1
        }
      }
      if (near > 210 ** 2) break
      const face = Math.abs(Math.round(mid.x * 8 - mid.z * 7))
      const kind =
        layout === 'ribbon'
          ? 0
          : layout === 'balcony'
            ? 2
            : layout === 'grid'
              ? profile[5] === 'glass'
                ? 1
                : 3
              : zone && usage === 'apartment' && draw < zone.balcony
                ? 5
                : zone && usage === 'apartment'
                  ? 3
                  : zone && usage === 'office' && draw < zone.ribbon
                    ? 1
                    : zone && usage === 'unknown'
                      ? draw < zone.shop
                        ? 7
                        : draw < zone.shop + zone.balcony * 0.55
                          ? 5
                          : draw > 1 - zone.ribbon
                            ? 0
                            : 4
                      : usage === 'apartment'
                        ? face % 5 === 0
                          ? 3
                          : 5
                        : usage === 'office'
                          ? seed % 2
                          : usage === 'house'
                            ? [3, 4, 6, 8][(seed + face) % 4]
                            : usage === 'shop'
                              ? 7
                              : seed % 9
      const tall = h > 20,
        close = near < 55 ** 2
      const period = [3.4, 3.8, 3.25, 3.5, 3.05, 3.15, 3.2, 3.45, 3.1][kind]
      const measuredLevels = profile?.[3] || styles[cursor]?.[2]
      const levels =
          measuredLevels && h / measuredLevels >= 2.45 && h / measuredLevels < 4.9
            ? measuredLevels
            : Math.max(1, Math.round(h / period)),
        step = h / levels
      const basis = new T.Matrix4().makeBasis(axis, up, normal)
      const metal =
        profile?.[5] === 'metal' ? 0x84878a : [0x363b3b, 0x736b61, 0xaea89e, 0xede9dc][(seed >>> 12) % 4]
      const detail = (
        u: number,
        y: number,
        out: number,
        width: number,
        height: number,
        thick: number,
        color: number,
        isGlass = false,
      ) => {
        const pos = mid
          .clone()
          .setY(y)
          .addScaledVector(axis, u)
          .addScaledVector(normal, out * side)
        const mat = basis
          .clone()
          .scale(new T.Vector3(width, height, thick))
          .setPosition(pos)
        if (isGlass) {
          panes.push(mat)
          colors.push(new T.Color(color))
        } else {
          ledges.push(mat)
          trimColors.push(new T.Color(color))
        }
      }
      // Narrow returns are often blind or have only a stairwell slot.
      if (layout === 'blank') break
      const measured = layout === 'ribbon' || layout === 'balcony' || layout === 'grid'
      const blind = !measured && ((w < 6 && face % 3 === 0) || face % 13 === 0)
      const ribbon = kind === 0 || (kind === 1 && tall),
        balcony = kind === 2 || kind === 5
      const supplied = profile?.[2]
      const count =
        supplied && w / supplied >= 1.35 && w / supplied < 6.2
          ? supplied
          : blind
            ? 1
            : ribbon
              ? Math.max(1, Math.round(w / 10))
              : Math.max(1, Math.floor(w / [3, 2.4, 3.9, 3.2, 4.1, 3.6, 3.1, 2.25, 3.4][kind]))
      const bay = w / count
      if (close || (near < 110 ** 2 && tall)) {
        detail(0, a.y + h - 0.125, 0.1, w, 0.23, 0.32, wall)
        if (close && w > 4) detail(-w * 0.5 + 0.24, a.y + h * 0.5, 0.12, 0.11, h, 0.13, metal)
      }
      if (close && w > 4 && !blind) {
        const end = w / 2 - 0.22
        for (let y = 1; y < h - 0.4; y += 2.8) detail(-end, a.y + y, 0.13, 0.21, 0.065, 0.19, 0x434441)
        if (h > 9 && w > 6 && face % 3 !== 0 && (usage === 'office' || usage === 'apartment') && side > 0) {
          // Lift headhouse and a pair of louvred roof plant units.
          detail(0.08 * w, a.y + h + 0.75, -1.05, 2.3, 1.5, 1.9, wall)
          detail(0.08 * w, a.y + h + 1.55, -1.05, 2.51, 0.12, 2.08, metal)
          for (const u of [-0.32 * w, -0.32 * w + 1.12]) {
            detail(u, a.y + h + 0.47, -0.66, 0.98, 0.91, 0.81, 0xb7b4a9)
            for (let n = 0; n < 5; n++)
              detail(u, a.y + h + 0.18 + n * 0.123, -0.237, 0.82, 0.064, 0.052, 0x535853)
          }
        }
        if (usage === 'house' || usage === 'apartment') {
          detail(end - 0.48, a.y + 1.18, 0.083, 0.95, 2.23, 0.17, 0x433c36)
          detail(end - 0.48, a.y + 2.38, 0.48, 1.53, 0.12, 1.04, metal)
          detail(end - 0.78, a.y + 1.14, 0.193, 0.036, 0.41, 0.057, 0xb3afa1)
        }
      }
      for (let l = 0; l < levels; l++) {
        const floor = a.y + l * step
        if (blind && face % 2 === 0) continue
        const shop = !measured && l === 0 && w > 6 && (usage === 'shop' || kind === 1 || kind === 7) && close
        const winH =
          step * (blind ? 0.36 : shop ? 0.77 : [0.41, 0.72, 0.62, 0.32, 0.47, 0.67, 0.25, 0.64, 0.49][kind])
        const width = blind
          ? Math.min(0.78, w * 0.42)
          : bay * (shop ? 0.91 : [0.974, 0.84, 0.63, 0.48, 0.52, 0.66, 0.43, 0.42, 0.57][kind])
        const y = floor + step * (blind ? 0.62 : kind === 6 ? 0.67 : balcony ? 0.44 : 0.51)
        if (!blind && near < 95 ** 2 && ribbon) detail(0, y - winH * 0.5 - 0.075, 0.115, w, 0.12, 0.31, metal)
        for (let j = 0; j < count; j++) {
          if (!measured && !blind && !ribbon && count >= 4 && j === face % count && kind % 2 === 0) continue
          const col = profile?.[4].length === count ? profile[4][j] : undefined
          const u =
            col !== undefined
              ? T.MathUtils.clamp((col - 0.5) * w, (width - w) / 2, (w - width) / 2)
              : blind
                ? ((face % 3) - 1) * w * 0.24
                : (j + 0.5) * bay - w * 0.5
          if (
            close &&
            !measured &&
            l === 0 &&
            (usage === 'house' || usage === 'apartment') &&
            w > 4 &&
            u + width / 2 > w / 2 - 1.3
          )
            continue
          const tone = (seed + 17 * l + j * 3) % 7
          const pane = kind === 1 ? 0x395867 : tone === 6 ? 0xafa99b : glass[tone % glass.length]
          onWindow?.(i / 3)
          if (glazing && near < 85 ** 2) {
            const edge = (x: number) => mid.clone().setY(y).addScaledVector(axis, x)
            glazing.add(
              edge(u - width / 2),
              edge(u + width / 2),
              normal.clone().multiplyScalar(side),
              winH,
              shop
                ? 'store'
                : blind
                  ? 'small'
                  : balcony
                    ? 'balcony'
                    : ribbon || width > 2.7
                      ? 'wide'
                      : width < 0.93
                        ? 'vertical'
                        : 'pair',
              draw,
              metal === 0xede9dc ? 'f' : '-',
              pane,
            )
          } else detail(u, y, 0.035, width, winH, 0.108, pane, true)
          if (!close) continue
          if (near < 40 ** 2 && !blind) {
            for (const sign of [-1, 1]) {
              detail(u + sign * width * 0.5, y, 0.108, 0.057, winH + 0.095, 0.09, metal)
              detail(u, y + sign * winH * 0.5, 0.11, width, 0.056, 0.104, metal)
            }
            if (
              !balcony &&
              width > 1 &&
              l > 0 &&
              step > 2.75 &&
              winH < step * 0.55 &&
              (face + l + j) % 4 === 0
            ) {
              const cy = y - winH * 0.5 - 0.44
              detail(u, cy, 0.27, 0.83, 0.51, 0.39, 0xd5d1c3)
              for (let n = -2; n <= 2; n++)
                detail(u - 0.08, cy + n * 0.078, 0.481, 0.5, 0.041, 0.036, 0x616663)
              detail(u, cy - 0.3, 0.25, 0.96, 0.061, 0.51, metal)
            }
          }
          if (!blind && (kind === 3 || kind === 4 || kind === 8))
            detail(u, y - winH * 0.5 - 0.055, 0.13, width + 0.19, 0.095, 0.33, metal)
          const mullions = ribbon ? Math.floor(width / 1.43) : blind || width < 1.4 || kind === 7 ? 0 : 1
          for (let v = 1; v <= mullions; v++)
            detail(u + width * (v / (mullions + 1) - 0.5), y, 0.105, 0.047, winH, 0.063, metal)
          if (!blind && balcony && l > 0 && near < 39 ** 2) {
            const depth = kind === 2 ? 0.89 : 0.62
            detail(u, floor + 0.1, depth / 2, bay - 0.09, 0.18, depth, wall)
            detail(
              u,
              floor + 0.61,
              depth,
              bay - 0.12,
              0.81,
              0.1,
              kind === 2 ? wall : (zone?.accent ?? 0x7f918e),
            )
            detail(u, floor + 1.06, depth, bay - 0.09, 0.055, 0.14, metal)
            detail(u - bay * 0.5 + 0.078, floor + 0.59, depth / 2, 0.073, 1, depth, wall)
          }
          if (shop) {
            detail(
              u,
              floor + step * 0.92,
              0.16,
              bay - 0.03,
              0.39,
              0.22,
              zone && face % 2 === 0 ? zone.accent : [0x80372e, 0x27675e, 0x344a6b][face % 3],
            )
            detail(u, floor + 0.22, 0.091, bay, 0.37, 0.16, metal)
          }
          if (shop) detail(u, floor + step * 0.897, 0.4, bay, 0.13, 0.9, metal)
        }
      }
      break
    }
  }
  if (exterior) {
    // Position-only GLBs lose GLTFLoader flat shading when the shared atlas replaces the material.
    if (!g.attributes.normal) g.computeVertexNormals()
    g.setAttribute('uv', uv)
    g.setAttribute('finish', layer)
    g.setAttribute('color', tint)
    mesh.material = exterior
    return
  }
  g.setAttribute('finish', finish)
  surface(mesh.material)
  g.setAttribute('color', tint)
  mesh.material.vertexColors = true
  mesh.material.color.set(0xffffff)
}

// Metric relief and seam spacing. Screen derivatives fade subpixel grout in the distance.
function surface(mat: T.MeshStandardMaterial) {
  mat.onBeforeCompile = (shader) => {
    const varying = 'varying vec3 facadePos; varying float coat;\n'
    shader.vertexShader =
      'attribute float finish;\n' +
      varying +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
 #include <begin_vertex>
 facadePos=position;
 coat=finish;`,
      )
    shader.fragmentShader =
      varying +
      `
 float joint(float x) {
   float size=max(fwidth(x),.0001);
   return (1.-smoothstep(.018,.018+size,abs(fract(x+.5)-.5)))*(1.-smoothstep(.15,.68,size));
 }
 ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
 #include <color_fragment>
 vec3 nwall=abs(normalize(cross(dFdx(facadePos),dFdy(facadePos))));
 float along=nwall.x>nwall.z?facadePos.z:facadePos.x;
 float vertical=facadePos.y;
 float tile=step(.5,coat)*(1.-step(1.5,coat));
 float sheet=step(1.5,coat)*(1.-step(2.5,coat));
 float glass=step(2.5,coat)*(1.-step(3.5,coat));
 float siding=step(3.5,coat);
 float seam=max(joint(along/mix(1.82,.24,tile)),joint(vertical/mix(mix(.91,.115,tile),.21,siding)));
 float ribs=joint(along/.14);
 diffuseColor.rgb*=1.-.24*mix(seam,ribs,sheet);
 diffuseColor.rgb*=.97+.03*sin(along*13.7+sin(along*7.6))*(1.-smoothstep(15.,55.,length(vViewPosition)));
 `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
 #include <roughnessmap_fragment>
 roughnessFactor=clamp(.91-.32*tile-.39*sheet-.62*glass+.14*seam,.2,1.);
 `,
        )
  }
}

// Flat roofs use membrane/concrete, pitched roofs get standing seams.
export function dressRoof(mesh: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>) {
  const g = mesh.geometry,
    p = g.attributes.position
  if (!g.attributes.normal) g.computeVertexNormals()
  const colors = new T.BufferAttribute(new Float32Array(p.count * 3), 3)
  const roof = new T.Color()
  for (let i = 0; i < p.count; i++) {
    const slope = Math.abs(g.attributes.normal?.getY(i) ?? 1) < 0.985
    const h = Math.round(p.getY(i) * 0.5)
    roof.setHex(
      slope
        ? [0x635c58, 0x46484a, 0x485764][Math.abs(h) % 3]
        : [0xaaa9a0, 0x929898, 0x80817c][Math.abs(h) % 3],
    )
    colors.setXYZ(i, roof.r, roof.g, roof.b)
  }
  g.setAttribute('color', colors)
  const m = mesh.material
  m.color.set(0xffffff)
  m.vertexColors = true
  m.onBeforeCompile = (s) => {
    const decl = 'varying vec3 roofPosition;\n'
    s.vertexShader =
      decl +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nroofPosition=position;')
    s.fragmentShader =
      decl +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    vec2 cell=roofPosition.xz/vec2(.52,3.);
    vec2 w=fwidth(cell);
    vec2 edge=(1.-smoothstep(vec2(.005),w+.006,abs(fract(cell+.5)-.5)))*(1.-smoothstep(vec2(.18),vec2(.66),w));
    diffuseColor.rgb*=1.-.3*max(edge.x,edge.y);`,
      )
  }
}
