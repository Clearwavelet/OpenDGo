import planting from '../data/planting.json'
import { asset } from '../assets'
import * as T from 'three'
import { frame } from '../track/TrackBuilder'
import { inStation, crossing, pitch } from '../track/NearScene'

const loader = new T.TextureLoader()
export function texture(file: string) {
  const t = loader.load(asset(file))
  t.colorSpace = T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 4
  return t
}

export const sunDirection = new T.Vector3(-0.73, 1.14, -0.52).normalize()
// Sample the upper hemisphere directly, aligning the photographed sun with the shadow camera.
function skyDome(scene: T.Scene) {
  const panorama = texture('sky.jpg')
  panorama.mapping = T.EquirectangularReflectionMapping
  scene.environment = panorama
  scene.environmentIntensity = 0.52
  panorama.wrapT = T.ClampToEdgeWrapping

  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { panorama: { value: panorama }, sunDir: { value: sunDirection } },
    vertexShader: `varying vec3 ray;
   void main(){
    ray=position;
    vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    gl_Position=p.xyww;
   }`,
    fragmentShader: `uniform sampler2D panorama;uniform vec3 sunDir;varying vec3 ray;
  void main(){
   vec3 d=normalize(ray);
   float u=.603+(atan(d.z,d.x)-atan(sunDir.z,sunDir.x))/6.2831853;
   float v=asin(clamp(d.y,-1.,1.))/3.14159265;
   vec3 sky=texture2D(panorama,vec2(u,.535+max(v,0.)*1.26)).rgb;
   sky=mix(vec3(dot(sky,vec3(.2126,.7152,.0722))),sky,1.44);
   sky*=vec3(.79,1.03,1.28);
   float cosine=max(dot(d,sunDir),0.);
   sky=max(sky,vec3(.035));sky+=vec3(1.,.89,.7)*(.18*pow(cosine,12.)+.46*pow(cosine,170.));
   gl_FragColor=vec4(mix(vec3(.69,.78,.86),sky,smoothstep(-.045,.112,d.y)),1.);
   #include <colorspace_fragment>
  }`,
  })
  const mesh = new T.Mesh(new T.SphereGeometry(1, 40, 20), mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 10
  return mesh
}

type Batch = { matrices: T.Matrix4[]; colors: T.Color[] }
const up = new T.Vector3(0, 1, 0)
const tau = 2 * Math.PI
export function createEnvironment(scene: T.Scene, leaves = texture('foliage.webp')) {
  scene.add(skyDome(scene))
  let seed = 8731
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const range = (a: number, b: number) => a + (b - a) * random()
  const bark = texture('japanese_zelkova_bark.jpg')
  leaves.wrapS = leaves.wrapT = T.ClampToEdgeWrapping
  const foliage = new T.MeshLambertMaterial({
    map: leaves,
    side: T.DoubleSide,
    alphaTest: 0.34,
    alphaToCoverage: true,
  })
  // Soften the dark backs of the leaves and keep foliage bright at grazing angles.
  foliage.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
   outgoingLight=outgoingLight*.72+diffuseColor.rgb*.33;
   #include <opaque_fragment>`,
    )
  }
  const trunk = new T.MeshLambertMaterial({ map: bark })
  const cylinder = new T.CylinderGeometry(0.6, 1, 1, 9, 1, true)
  const geometry: T.BufferGeometry[] = [cylinder]
  for (let i = 0; i < 4; i++) {
    const g = new T.PlaneGeometry(1, 1, 2, 2)
    const uv = g.attributes.uv,
      pos = g.attributes.position
    for (let j = 0; j < uv.count; j++) {
      const x = uv.getX(j),
        y = uv.getY(j)
      uv.setXY(
        j,
        ((i % 2) + 0.006 + x * 0.988) * 0.5,
        (1 - (i >> 1) + 0.007 + y * (i === 3 ? 0.548 : 0.986)) * 0.5,
      )
      pos.setXYZ(j, x - 0.5, y - (i === 3 ? 0.16 : 0.04), -0.17 * (x - 0.5) ** 2 + 0.08 * y * y)
    }
    g.computeVertexNormals()
    geometry.push(g)
  }
  const chunks = new Map<number, Map<number, Batch>>()
  function instance(
    m: number,
    kind: number,
    p: T.Vector3,
    q: T.Quaternion,
    size: T.Vector3,
    tint: T.Color,
  ) {
    const id = Math.floor(m / 80)
    if (!chunks.has(id)) chunks.set(id, new Map())
    const map = chunks.get(id)!
    if (!map.has(kind)) map.set(kind, { matrices: [], colors: [] })
    const b = map.get(kind)!
    b.matrices.push(new T.Matrix4().compose(p, q, size))
    b.colors.push(tint)
  }
  function stem(m: number, a: T.Vector3, b: T.Vector3, r: number) {
    const vec = b.clone().sub(a)
    instance(
      m,
      0,
      a.clone().lerp(b, 0.5),
      new T.Quaternion().setFromUnitVectors(up, vec.clone().normalize()),
      new T.Vector3(r, vec.length() + 0.04, r),
      new T.Color(0.38, 0.35, 0.31),
    )
  }
  function spray(
    m: number,
    p: T.Vector3,
    angle: number,
    tilt: number,
    height: number,
    shade: number,
    grass = false,
  ) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(tilt, angle, range(-0.28, 0.28), 'YXZ'))
    const green = range(0.81, 1.09)
    const tint = new T.Color(range(0.65, 1.05), green, range(0.68, 1.04)).multiplyScalar(shade)
    if (grass) {
      const dry = range(0, 0.8)
      tint.multiply(new T.Color(1.1 + dry, 1.02 - dry * 0.17, 0.86 - dry * 0.32))
    }
    instance(
      m,
      grass ? 4 : 1 + Math.floor(random() * 3),
      p,
      q,
      new T.Vector3(height * (grass ? range(1.2, 2.2) : range(0.88, 1.32)), height, height),
      tint,
    )
  }
  function tree(m: number, x: number, y: number, h: number) {
    const origin = frame(m).at(x, y)
    if (y < 1) stem(m, origin.clone().addScaledVector(up, -7), origin, h * 0.03)
    const phase = random() * tau,
      base = origin.clone().add(new T.Vector3(range(-0.29, 0.29), h * 0.37, range(-0.29, 0.29)))
    stem(m, origin, base, h * 0.028)
    const width = range(0.18, 0.325) * h
    for (let j = 0; j < 9; j++) {
      const angle = j * 2.4 + phase
      const arm = new T.Vector3(Math.sin(angle), 0, Math.cos(angle))
      const root = base.clone().addScaledVector(up, j * 0.035 * h)
      const joint = root
        .clone()
        .addScaledVector(arm, width * range(0.34, 0.52))
        .addScaledVector(up, h * range(0.06, 0.14))
      const tip = joint
        .clone()
        .addScaledVector(arm, width * range(0.12, 0.39))
        .addScaledVector(up, h * range(0.05, 0.16))
      stem(m, root, joint, h * 0.011)
      stem(m, joint, tip, h * 0.006)
      for (let k = 0; k < 8; k++) {
        const a = angle + k * 2.4
        const pos = tip.clone().lerp(joint, random() * 0.72)
        spray(m, pos, a, range(0.12, 1.45), h * range(0.17, 0.318), range(0.35, 0.81) + j * 0.073)
      }
    }
    stem(m, base, base.clone().addScaledVector(up, h * 0.315), h * 0.019)
  }
  function bush(m: number, x: number, y: number, h: number) {
    const f = frame(m)
    if (h > 1.2) stem(m, f.at(x, y - 4), f.at(x, y + h * 0.52), 0.042)
    for (let k = 0; k < 14; k++) {
      const p = f
        .at(x + range(-0.37, 0.37), y + random() * 0.33)
        .addScaledVector(f.forward, range(-0.44, 0.44))
      spray(m, p, random() * tau, range(0.05, 1.04), h * range(0.53, 1.21), range(0.52, 1.04))
    }
  }
  for (let x = -12; x < 13; x += 0.83) bush(553, x, 9.52, range(0.86, 1.7))
  for (let m = 744; m < 809; m += 0.87) bush(m, 8.63, 0.12, range(2.7, 3.9))
  for (const [m, x, h] of [
    [591, -9, 8],
    [610, -10, 7],
    [751, 9, 7],
    [780, 8.8, 7.8],
    [800, 10, 9],
    [1009, 10, 7],
    [1031, -6, 8],
    [1264, -6, 7],
    [1302, 10, 9],
    [1533, -8, 9],
    [2552, -6, 7],
    [2590, -6, 8],
    [2819, 13, 8],
  ]) {
    tree(m, x, -0.75, h)
  }
  for (let m = 2304; m < 2420; m += range(5, 12)) {
    if (!crossing(m)) tree(m, -range(7, 11), -1, range(6, 11))
  }
  for (let m = 1001; m < 2795; m += range(1.1, 2.8)) {
    if (inStation(m) || crossing(m) || m > 2590) continue
    const cutting = m > 1310 && m < 1545
    for (const s of [-1, 1]) {
      const edge = s < 0 ? 0 : pitch(m)
      if (cutting) {
        const h = range(5.3, 10.6)
        if (random() < 0.56) {
          const anchor = frame(m).at(edge + s * 4.91, 4.95)
          for (let j = 0; j < 6; j++)
            spray(m, anchor, j * 1.173, range(1.9, 3.14), range(1.03, 2.78), range(0.54, 1.06))
        }
        if (random() < 0.35) tree(m, edge + s * range(6.6, 8.4), 3.2, h)
        bush(m, edge + s * 5.97, 4.65, range(1.55, 3.1))
        if (random() < 0.55) bush(m, edge + s * 4.32, 0.09, range(0.7, 1.64))
      } else if (random() < 0.25) {
        if (random() < 0.31) tree(m, edge + s * range(5.9, 7.3), -0.9, range(5.5, 9.5))
        bush(m, edge + s * 4.55, -0.45, range(1.4, 3.25))
      }
    }
  }
  for (let m = 595; m < 2795; m += range(0.42, 1.05)) {
    if (inStation(m) || crossing(m) || (m > 1070 && m < 1155)) continue
    for (const s of [-1, 1]) {
      if (random() < 0.51 + 0.34 * Math.sin(0.48 * m + s) + 0.17 * Math.cos(m * 0.12)) continue
      const f = frame(m)
      const edge = s < 0 ? 0 : pitch(m)
      const p = f.at(edge + s * range(1.82, 2.08), 0.61)
      if (random() < 0.55) {
        const verge = f.at(edge + s * range(2.94, 3.2), 0.24)
        for (let j = 0; j < 4; j++)
          spray(
            m,
            verge,
            j * 0.93 + random(),
            range(-0.35, 0.35),
            range(0.35, 1.05),
            range(0.84, 1.3),
            true,
          )
      }
      for (let j = 0; j < 3; j++)
        spray(
          m,
          p,
          (j * Math.PI) / 3 + random(),
          range(-0.35, 0.35),
          range(0.14, 0.48),
          range(0.7, 1.25),
          true,
        )
    }
  }
  for (const x of [-24, -17, 16, 24]) tree(590, x, 0.86, 7.4)
  for (let m = 739; m < 749; m += 0.75) bush(m, 8.32, 0.32, range(2.6, 4.2))
  for (const m of [743, 746, 749]) tree(m, 9.68, -0.45, range(7, 9))
  for (const m of [1825, 1843, 1968, 2059, 2091, 2211, 2245, 2331, 2372]) {
    const side = [1825, 1843, 2372].includes(m) ? -1 : 1
    for (let j = 0; j < 4; j++) bush(m + j * 0.82, side < 0 ? -5.89 : 10.03, 0.24, range(1.9, 3.2))
  }
  // Classified aerial crowns. Positions are already in ENU, independent of track curvature.
  for (const [m, x, y, z, h] of planting) {
    const origin = new T.Vector3(x, y, z)
    stem(
      m,
      origin.clone().addScaledVector(up, -1.1),
      origin.clone().addScaledVector(up, h * 0.68),
      h * 0.024,
    )
    const phase = random() * tau
    for (let i = 0; i < 12; i++) {
      const az = phase + 2.4 * i
      const spread = h * (i < 8 ? 0.21 : 0.105)
      const p = origin
        .clone()
        .add(new T.Vector3(Math.cos(az) * spread, h * (0.43 + i * 0.032), Math.sin(az) * spread))
      spray(m, p, az, range(0.15, 1.35), h * range(0.36, 0.53), 0.53 + i * 0.04)
    }
  }
  const groups: T.Group[] = []
  chunks.forEach((batches, id) => {
    const group = new T.Group()
    group.userData.centre = id * 80 + 40
    for (const [type, b] of batches) {
      const mesh = new T.InstancedMesh(geometry[type], type === 0 ? trunk : foliage, b.matrices.length)
      b.matrices.forEach((mat, i) => {
        mesh.setMatrixAt(i, mat)
        mesh.setColorAt(i, b.colors[i])
      })
      mesh.castShadow = type !== 4
      mesh.receiveShadow = true
      group.add(mesh)
    }
    scene.add(group)
    groups.push(group)
  })
  return (d: number) => {
    for (const group of groups) group.visible = Math.abs(group.userData.centre - d) < 420
  }
}
