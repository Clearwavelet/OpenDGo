import { addStoneDetail } from '../../../../route-sdk/railway/StreetMaterials'
import { trackLanes } from '../../../../route-sdk/railway/Envelope'
import { clearance } from '../../../../route-sdk/railway/Envelope'
import { stationStyles, layout, merges, islands, cuttings, river } from '../data/extension'
import { extend } from '../../../../route-sdk/railway/Alignment'
import { survey as extension, grades, stops, covered } from '../data/extension'
import { asset } from '../assets'
import { pitch, inStation, crossing, elevated } from './NearScene'
import * as T from 'three'
import { toLocal } from '../geo/CoordinateSystem'
import { track } from '../data/odakyu_sample_track'

const up = new T.Vector3(0, 1, 0)
// Smooth short survey segments at uniform chainage to prevent abrupt yaw.
const survey = new T.CatmullRomCurve3(track.map(toLocal))
survey.arcLengthDivisions = 16000
const samples = survey.getSpacedPoints(Math.ceil(survey.getLength() / 4))
const smooth = samples.map((p, i) => {
  const radius = Math.min(7, i, samples.length - 1 - i)
  const sum = p.clone().multiplyScalar(radius + 1)
  for (let j = 1; j <= radius; j++) {
    sum.addScaledVector(samples[i - j], radius + 1 - j)
    sum.addScaledVector(samples[i + j], radius + 1 - j)
  }
  return sum.divideScalar((radius + 1) ** 2)
})
export const { curve, start: legacyLength, distance } = extend(smooth, extension, grades)
export const stations = stops.map(({ name, m }, i) => ({
  name,
  m: Math.round(distance(m) * 10) / 10,
  code: 'OH ' + String(i + 1).padStart(2, '0'),
}))
stations[stations.length - 1].m = Math.floor(curve.getLength() * 10) / 10
export const tunnels = covered.map((pair) => pair.map(distance))
export const inboundSwitch: [number, number] = [distance(4432), distance(4538)]
export const plan = {
  start: legacyLength,
  crossovers: [[...inboundSwitch, 3, 2]],
  merges: merges.map((p) => p.map(distance)),
  layout: layout.map(([m, ...y]) => [distance(m), ...y]),
  stations: stations
    .slice(5)
    .map((r, i) => ({ ...r, ...stationStyles[r.name], island: islands.includes(i + 6) })),
  covered: tunnels,
  cuttings: cuttings.map((p) => p.map(distance)),
  river: river.map((p) => p.map(distance)),
}
const lanesAt = trackLanes(plan)
export function reviewOffset(m: number) {
  if (m < legacyLength) return [pitch(m) * T.MathUtils.smoothstep(m, 198, 260), 0]
  const [, , [x, y], [outer]] = lanesAt(m)
  return [T.MathUtils.lerp(outer, x, T.MathUtils.smoothstep(m, ...inboundSwitch)), y]
}
export const envelope = clearance(plan)
curve.arcLengthDivisions = 16000
export const length = curve.getLength()
const point = (d: number) => curve.getPointAt(T.MathUtils.clamp(d / length, 0, 1))
export function frame(d: number) {
  const center = point(d)
  const forward = point(d + 2)
    .sub(point(d - 2))
    .normalize()
  const right = forward.clone().cross(up).normalize()
  const at = (x: number, y: number) => center.clone().addScaledVector(right, x).addScaledVector(up, y)
  return { center, forward, right, at }
}

export function buildTrack(chips?: T.Texture) {
  const length = legacyLength
  const group = new T.Group()
  const batches = new Map<number, T.Matrix4[]>()
  function box(
    color: number,
    pos: T.Vector3,
    width: number,
    height: number,
    depth: number,
    dir?: T.Vector3,
  ) {
    const m = new T.Matrix4()
    if (dir) m.lookAt(dir, new T.Vector3(), up)
    m.scale(new T.Vector3(width, height, depth)).setPosition(pos)
    if (!batches.has(color)) batches.set(color, [])
    batches.get(color)!.push(m)
  }
  function beam(color: number, a: T.Vector3, b: T.Vector3, w: number, h = w) {
    box(color, a.clone().lerp(b, 0.5), w, h, a.distanceTo(b) + 0.008, b.clone().sub(a))
  }
  const steel = 0x687780,
    wire = 0x302f32
  function lanes(d: number) {
    const w = pitch(d)
    if (d < 260) return [0]
    return d >= 3450 ? [0, 8.4, 12.6, w] : [0, w]
  }
  // Deck noise allowance 0.65 m. Adjacent beds share their inside face.
  const vertices: number[] = [],
    indices: number[] = [],
    uv: number[] = []
  const count = Math.ceil(length / 2)
  for (let i = 0; i <= count; i++) {
    const d = (i * length) / count,
      a = frame(d)
    for (const [x, y] of [
      [-2.1, 0.3],
      [-2.1, 0.65],
      [2.1, 0.65],
      [pitch(d) + 2.1, 0.65],
      [pitch(d) + 2.1, 0.3],
    ]) {
      vertices.push(...a.at(x, y).toArray())
      uv.push(x, d)
    }
    if (!i) continue
    const b = frame(((i - 1) * length) / count)
    for (let j = 0; j < 5; j++) {
      const k = 5 * (i - 1) + j,
        n = 5 * (i - 1) + ((j + 1) % 5)
      indices.push(k, n, k + 5, n, n + 5, k + 5)
    }
    for (const x of lanes(d)) {
      const prev = x === pitch(d) ? pitch(((i - 1) * length) / count) : x
      for (const sign of [-1, 1]) {
        // Gauge is measured between inner rail faces.
        const r = x + (sign * (1.067 + 0.07)) / 2
        beam(0x59443b, a.at(r, 0.87), b.at(prev + r - x, 0.87), 0.052, 0.12)
        beam(0xbac3c9, a.at(r, 0.95), b.at(prev + r - x, 0.95), 0.07, 0.045)
      }
      beam(wire, a.at(x, 6.1), b.at(prev, 6.1), 0.024)
      const sag = (m: number) => 7.14 - 0.46 * Math.sin((Math.PI * (m % 45)) / 45)
      beam(wire, a.at(x, sag(d)), b.at(prev, sag(((i - 1) * length) / count)), 0.019)
    }
  }
  const bed = new T.BufferGeometry()
  bed.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  bed.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  bed.setIndex(indices)
  bed.computeVertexNormals()
  const map = new T.TextureLoader().load(asset('rocky_gravel.jpg'))
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(0.33, 0.33)
  map.anisotropy = 8
  const ballast = new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.029,
    side: T.DoubleSide,
    roughness: 0.97,
  })
  ballast.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec3 stone=texture2D(map,vMapUv).rgb;
      vec2 metres=vMapUv/.33;
      float gray=dot(stone,vec3(.31,.51,.18));
      float nearRail=min(abs(metres.x),abs(metres.x-4.2));
      float grime=1.-.32*(1.-smoothstep(.1,.88,nearRail));
      float line=abs(fract(metres.y/.625+.5)-.5);
      float shade=mix(.54,1.,smoothstep(.16,.38,line));
      diffuseColor.rgb*=gray*vec3(1.19,1.08,.98)*grime*mix(shade,1.,smoothstep(.97,1.22,nearRail));`,
    )
  }
  if (chips) addStoneDetail(ballast, chips)
  group.add(new T.Mesh(bed, ballast))
  for (let d = 0; d < length; d += 0.625) {
    const a = frame(d)
    for (const x of lanes(d)) {
      box(d < 555 ? 0x736962 : 0x98938b, a.at(x, 0.73), 2.1, 0.16, 0.24, a.forward)
      if (d < 1000 && !crossing(d))
        for (const r of [-0.5685, 0.5685]) {
          box(0x4b413a, a.at(x + r, 0.827), 0.27, 0.045, 0.19, a.forward)
          for (const side of [-1, 1])
            box(0x7c614d, a.at(x + r + side * 0.092, 0.86), 0.046, 0.05, 0.09, a.forward)
        }
    }
  }
  for (let d = 0; d < length; d += 9) {
    const { at, forward } = frame(d)
    if (d < 1000 || inStation(d)) continue
    for (const x of lanes(d)) {
      const top = 7.14 - 0.46 * Math.sin((Math.PI * (d % 45)) / 45)
      box(wire, at(x, (top + 6.1) / 2), 0.015, top - 6.1, 0.015)
    }
    if (d % 45) continue
    for (const x of [-2.8, pitch(d) + 2.8]) {
      box(steel, at(x, 3.65), 0.23, 8.5, 0.26, forward.clone().setY(0))
      box(0x92928b, at(x, 0.25), 0.62, 1.5, 0.62, forward)
    }
    for (const h of [7.65, 8.26]) beam(steel, at(-2.94, h), at(pitch(d) + 2.94, h), 0.19, 0.12)
    for (let i = 0; i < 16; i++) {
      const x = -2.8 + (i * (pitch(d) + 5.6)) / 16
      beam(steel, at(x, i % 2 ? 8.26 : 7.65), at(x + (pitch(d) + 5.6) / 16, i % 2 ? 7.65 : 8.26), 0.07)
    }
    for (const x of lanes(d)) {
      box(wire, at(x, 7.4), 0.09, 0.52, 0.09)
      beam(steel, at(x - 1, 7.65), at(x, 6.1), 0.045)
    }
  }
  for (let d = 0; d < length; d += 4) {
    const a = frame(d),
      b = frame(Math.min(length, d + 4)),
      w = pitch(d)
    const bridge = elevated(d)
    beam(bridge ? 0x868581 : 0x645f52, a.at(w / 2, -0.16), b.at(pitch(d + 4) / 2, -0.16), w + 6.6, 0.95)
    if (bridge && d % 24 === 0) box(0x969692, a.at(w / 2, -6), w + 1, 12, 1.5, a.forward.clone().setY(0))
    if (!crossing(d) && !inStation(d)) {
      for (const x of [-2.56, w + 2.56]) beam(0x85817b, a.at(x, 0.46), b.at(x, 0.46), 0.58, 0.29)
    }
  }
  // Visual turnout geometry. Shared running rails stay continuous on the cab path.
  const branch = (a: number, b: number, start: number, end: number) => {
    const at = (m: number, r: number) =>
      frame(m).at(T.MathUtils.lerp(start, end, T.MathUtils.smoothstep(m, a, b)) + r, 0.953)
    for (let m = a; m < b; m += 0.5) {
      for (const sign of [-1, 1]) {
        const r = sign * 0.5685
        beam(0xbbb6aa, at(m, r), at(m + 0.5, r), 0.066, 0.055)
        beam(
          0x4f3c34,
          at(m, r).setY(at(m, r).y - 0.075),
          at(m + 0.5, r).setY(at(m + 0.5, r).y - 0.075),
          0.08,
          0.11,
        )
        if (Math.abs(m - (a + b) / 2) < 9)
          beam(0x74665c, at(m, r * 0.78), at(m + 0.5, r * 0.78), 0.052, 0.06)
      }
    }
    for (let m = a + 2; m < b; m += 0.625) {
      if (start > end) continue
      const xx = 4.2 * T.MathUtils.smoothstep(m, a, b)
      if (a === 198) box(0x77716c, frame(m).at(xx, 0.726), 2.1, 0.15, 0.23, frame(m).forward)
      if (m < a + 13 || m > b - 13) continue
      box(0x716a61, frame(m).at(2.1, 0.728), 2.22, 0.153, 0.23, frame(m).forward)
    }
    for (const m of [a + 6, b - 6]) {
      const x = m === a + 6 ? start : end
      box(0x635b4f, frame(m).at(x + 1.28, 0.91), 0.54, 0.26, 0.88, frame(m).forward)
      for (const dz of [-0.21, 0.21])
        box(0x46433f, frame(m + dz).at(x + 0.4, 0.85), 1.94, 0.07, 0.08, frame(m).forward)
    }
  }
  branch(198, 260, 0, 4.2)
  for (let m = 198; m < 260; m++) {
    const pt = (v: number) => frame(v).at(4.2 * T.MathUtils.smoothstep(v, 198, 260), 6.1)
    beam(wire, pt(m), pt(m + 1), 0.022)
  }
  branch(266, 348, 0, 4.2)
  branch(266, 348, 4.2, 0)
  branch(615, 694, 0, 4.2)
  for (let m = 174; m < 620; m += 0.5) {
    const x = (v: number) =>
      -4.2 * T.MathUtils.smoothstep(v, 174, 240) * (1 - T.MathUtils.smoothstep(v, 557, 620))
    for (const r of [-0.5685, 0.5685])
      beam(0xafa99e, frame(m).at(x(m) + r, 0.95), frame(m + 0.5).at(x(m + 0.5) + r, 0.95), 0.071, 0.08)
    if (m > 194 && m < 600) box(0x796e62, frame(m).at(x(m), 0.73), 2.09, 0.16, 0.22, frame(m).forward)
    if (m <= 540 && m % 2 === 0)
      beam(wire, frame(m).at(x(m), 6.1), frame(m + 2).at(x(m + 2), 6.1), 0.022)
    if (m % 2 === 0) box(0x5d5753, frame(m).at(-4.2, 0.35), 4.22, 0.6, 2.14, frame(m).forward)
  }
  // Diverging approaches to the two central tracks at Yoyogi-Uehara.
  const lane = (m: number, side: number) => pitch(m) / 2 + side * 2.1
  for (let d = 3350; d < 3450; d += 0.625) {
    for (const side of [-1, 1]) {
      const x = lane(d, side)
      for (const r of [-0.5685, 0.5685])
        beam(
          0xbac3c9,
          frame(d).at(x + r, 0.95),
          frame(d + 0.625).at(lane(d + 0.625, side) + r, 0.95),
          0.07,
          0.05,
        )
      if (d > 3380) box(0x908e88, frame(d).at(x, 0.73), 2.1, 0.16, 0.24, frame(d).forward)
    }
  }
  const cube = new T.BoxGeometry()
  for (const [color, matrices] of batches) {
    const surface =
      color === 0xbac3c9
        ? new T.MeshPhongMaterial({ color, shininess: 68, specular: 0xd3dbde })
        : new T.MeshLambertMaterial({ color })
    const mesh = new T.InstancedMesh(cube, surface, matrices.length)
    mesh.castShadow = color === 0x687780 || color === 0x98938b || color === 0x59443b
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
    group.add(mesh)
  }
  return group
}
