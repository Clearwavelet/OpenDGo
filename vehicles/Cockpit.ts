import { cabFinishes } from './Finishes'
import * as T from 'three'
import { fittings } from './Details'
import { notches, type Service } from '../OpenDGo/src/PhysicsEngine'

// A separate near-field pass preserves world depth precision and keeps instruments
// out of exposure metering. Copy the world projection so the glass and track share a vanishing point.
export function cockpit(id: string, rain: boolean, sunset: boolean) {
  const modern = id === '5000',
    local = id === 'enoden'
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera()
  const sky = new T.HemisphereLight(0xe3edff, 0xb2a598, 1.6)
  const sun = new T.DirectionalLight(sunset ? 0xffc394 : 0xfff4de, 2)
  sun.position.set(-2, 5, 1)
  scene.add(sky, sun)
  const panel = local ? 0x506459 : modern ? 0x34363b : 0x424849,
    rubber = 0x15171b,
    metal = 0x858b89,
    lining = 0xc4bfb3
  const { box, rod, add, finish } = fittings(scene)
  // Metres about the seated eye, -Z towards the track. Windshield stands
  // behind the hood, with the side window returning along the driver's left.
  box(lining, 0.52, -0.975, -1.17, 2.86, 1.02, 0.12)
  box(rubber, 0.52, -0.459, -1.084, 2.73, 0.043, 0.105, 0.012)
  box(lining, 0.52, 0.653, -1.05, 2.86, 0.36, 0.22, 0.04)
  box(rubber, 0.52, 0.478, -1.02, 2.8, 0.039, 0.11)
  const left = local ? -0.66 : -0.758
  for (const [x, w] of [
    [left, 0.137],
    [1.75, 0.18],
  ]) {
    box(lining, x, -0.05, -1.089, w, 1.12, 0.19, 0.027)
    box(rubber, x + w * 0.49, -0.02, -1.112, 0.048, 1.02, 0.116, 0.012)
    box(rubber, x - w * 0.5, -0.02, -1.067, 0.036, 1.02, 0.13, 0.01)
    box(metal, x, 0.097, -0.988, 0.014, 0.62, 0.012, 0.005, 1)
    for (let j = -2; j <= 2; j++)
      add(
        new T.CylinderGeometry(0.005, 0.005, 0.012, 12).rotateX(Math.PI / 2),
        metal,
        x - 0.035,
        j * 0.155,
        -0.991,
        1,
      )
  }
  box(lining, left - 0.08, -0.79, -0.55, 0.15, 1.02, 1.16)
  box(rubber, left - 0.055, -0.302, -0.55, 0.117, 0.03, 1.16)
  box(lining, left - 0.045, 0, -0.59, 0.082, 1.14, 0.09, 0.015)
  box(metal, left + 0.001, 0, -0.59, 0.019, 0.85, 0.032, 0.006, 1)
  // Retractable sun shade and its pull.
  box(0x44494a, -0.037, 0.438, -0.938, 1.26, 0.081, 0.056, 0.018)
  box(rubber, -0.037, 0.393, -0.933, 1.25, 0.014, 0.017)
  rod(0x99988f, [-0.573, 0.412, -0.91], [-0.573, 0.229, -0.91], 0.003)
  box(rubber, -0.573, 0.224, -0.91, 0.028, 0.021, 0.012, 0.005)
  box(0x45494a, 0.52, -0.499, -1.013, 2.76, 0.064, 0.242, 0.016)
  box(0x34383b, 0.48, -0.852, -0.794, 2.78, 0.41, 0.555, 0.014)
  box(panel, 0.48, -0.916, -0.324, 2.78, 0.482, 0.476)
  for (let j = 0; j < 32; j++) box(rubber, -0.703 + j * 0.006, -0.645, -0.876, 0.003, 0.004, 0.062)
  const screen = document.createElement('canvas')
  screen.width = 1536
  screen.height = 264
  const ctx = screen.getContext('2d')!,
    map = new T.CanvasTexture(screen)
  map.colorSpace = T.SRGBColorSpace
  map.generateMipmaps = false
  map.minFilter = T.LinearFilter
  function surface(
    parent: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    start: number,
    size: number,
  ) {
    const geometry = new T.PlaneGeometry(w, h),
      uv = geometry.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setX(i, (start + size * uv.getX(i)) / 1536)
    const display = new T.Mesh(geometry, new T.MeshBasicMaterial({ map }))
    display.position.set(x, y, z)
    parent.add(display)
  }
  // Sloped instrument enclosure, with a separate inward-facing right wing.
  box(panel, 0.237, -0.736, -0.791, 1.602, 0.189, 0.624, 0.033)
  box(rubber, 0.24, -0.663, -0.5, 1.57, 0.023, 0.087, 0.011)
  function bank(x: number, z: number, width: number, yaw: number) {
    const group = new T.Group()
    group.position.set(x, -0.542, z)
    group.rotation.order = 'YXZ'
    group.rotation.set(-0.24, yaw, 0)
    scene.add(group)
    const b = fittings(group)
    b.box(panel, 0, 0, -0.064, width, 0.244, 0.126, 0.019)
    b.box(0x26292b, 0, 0.117, -0.033, width, 0.022, 0.135, 0.009)
    b.box(rubber, 0, -0.106, 0.001, width - 0.015, 0.013, 0.019)
    for (const k of [-1, 1])
      for (const j of [-1, 1])
        b.add(
          new T.CylinderGeometry(0.003, 0.003, 0.004, 10).rotateX(Math.PI / 2),
          metal,
          k * (width / 2 - 0.016),
          j * 0.087,
          0,
          1,
        )
    return { group, b }
  }
  const main = bank(-0.054, -0.858, 0.814, 0)
  for (const [i, x] of [
    [0, -0.183],
    [1, 0.166],
  ]) {
    if (i === 0 && !modern) {
      for (const k of [-1, 1]) {
        main.b.add(
          new T.CylinderGeometry(0.074, 0.074, 0.024, 48).rotateX(Math.PI / 2),
          rubber,
          x + k * 0.079,
          -0.013,
          0.007,
        )
        main.b.box(k === 1 ? 0x6f784c : 0x22282c, x + k * 0.078, 0.077, 0.004, 0.122, 0.022, 0.01)
      }
      surface(main.group, x, -0.013, 0.021, 0.31, 0.15, 0, 526)
    } else if (i === 1) {
      main.b.box(rubber, x, 0, 0.003, 0.299, 0.199, 0.028, 0.011)
      surface(main.group, x, 0.001, 0.018, 0.276, 0.167, 528, 483)
    }
  }
  if (modern) {
    main.b.box(rubber, -0.183, 0, 0.012, 0.314, 0.198, 0.026, 0.008)
    surface(main.group, -0.183, 0, 0.026, 0.291, 0.169, 0, 512)
  }
  for (let i = 0; i < 4; i++)
    main.b.box(i === 2 ? 0xacca57 : rubber, 0.337, 0.046 - i * 0.03, 0.006, 0.012, 0.014, 0.012)
  main.b.finish()
  const wing = bank(0.637, -0.804, 0.398, -0.33)
  if (modern) {
    wing.b.box(rubber, 0, 0, 0.001, 0.309, 0.198, 0.031, 0.01)
    surface(wing.group, 0, 0, 0.018, 0.283, 0.169, 1036, 500)
  } else {
    for (let i = 0; i < 5; i++) {
      const x = -0.135 + i * 0.066
      wing.b.box(rubber, x, 0, 0.003, 0.046, 0.087, 0.015, 0.006)
      wing.b.box(0x90918b, x, 0.06, 0.003, 0.043, 0.012, 0.006)
      wing.b.box(i === 4 ? 0xab4830 : 0x2b3033, x, -0.016, 0.022, 0.025, 0.037, 0.037, 0.006)
    }
  }
  wing.b.finish()
  // Timetable clip, flexible microphone, recessed radio handset.
  const clip = new T.Group()
  clip.position.set(modern ? 0.377 : -0.448, -0.432, -0.763)
  clip.rotation.order = 'YXZ'
  clip.rotation.set(-0.18, modern ? -0.33 : 0.31, 0)
  scene.add(clip)
  const c = fittings(clip)
  c.box(0x26292c, 0, 0, 0, 0.119, 0.244, 0.028, 0.007)
  c.box(0xf1e7cc, 0.007, 0, 0.016, 0.09, 0.22, 0.003)
  c.box(metal, 0.007, 0.108, 0.02, 0.059, 0.015, 0.01, 0.003, 1)
  c.box(rubber, -0.048, 0, 0.018, 0.016, 0.227, 0.009)
  const page = document.createElement('canvas')
  page.width = 380
  page.height = 960
  const paper = new T.CanvasTexture(page)
  paper.colorSpace = T.SRGBColorSpace
  const sheet = new T.Mesh(
    new T.PlaneGeometry(0.087, 0.205),
    new T.MeshStandardMaterial({ map: paper, roughness: 1 }),
  )
  sheet.position.set(0.007, -0.002, 0.018)
  clip.add(sheet)
  let printed = -1
  function printSchedule(g: Service) {
    if (printed === g.next) return
    printed = g.next
    const pen = page.getContext('2d')!
    pen.fillStyle = '#f5ebd4'
    pen.fillRect(0, 0, 380, 960)
    pen.fillStyle = '#292c31'
    pen.font = 'bold 32px sans-serif'
    pen.fillText('乗務行路表', 95, 65)
    g.stops.forEach((s, i) => {
      const y = 97 + i * 43
      if (i === g.next) {
        pen.fillStyle = '#f1c485'
        pen.fillRect(8, y, 364, 41)
      }
      pen.fillStyle = i % 4 ? '#77746b' : '#954a36'
      pen.fillRect(8, y, 364, 2)
      pen.fillStyle = '#29292c'
      pen.font = 'bold 25px sans-serif'
      pen.fillText(s.name, 21, y + 30, 175)
      pen.fillText(new Date((g.due[i] + 28080) * 1000).toISOString().slice(11, 19), 212, y + 30)
    })
    paper.needsUpdate = true
  }
  c.finish()
  const mic = new T.CatmullRomCurve3([
    new T.Vector3(0.49, -0.642, -0.58),
    new T.Vector3(0.49, -0.52, -0.59),
    new T.Vector3(0.44, -0.436, -0.606),
  ])
  add(new T.TubeGeometry(mic, 16, 0.005, 8, false), metal, 0, 0, 0, 1)
  rod(rubber, [0.445, -0.442, -0.605], [0.423, -0.41, -0.61], 0.011)
  box(rubber, 0.33, -0.64, -0.647, 0.088, 0.023, 0.243, 0.009)
  box(0x242731, 0.33, -0.62, -0.647, 0.05, 0.031, 0.198, 0.013)
  for (const z of [-0.724, -0.57]) box(0x1a1d21, 0.33, -0.605, z, 0.059, 0.042, 0.057, 0.012)
  for (const x of [-0.065, 0.145, 0.207]) {
    box(0x202425, x, -0.645, -0.69, 0.052, 0.017, 0.096, 0.005)
    for (const k of [-1, 1])
      box(k > 0 ? 0x729859 : 0x9d4334, x, -0.631, -0.69 + k * 0.023, 0.029, 0.015, 0.024, 0.004)
  }
  box(rubber, -0.309, -0.641, -0.635, 0.123, 0.019, 0.182, 0.008)
  for (let j = 0; j < 14; j++)
    box(j === 9 ? 0x89ba6a : metal, -0.353, -0.63, -0.73 + j * 0.011, 0.017, 0.002, 0.003)
  const pivot = new T.Group()
  scene.add(pivot)
  pivot.position.set(-0.308, -0.634, -0.628)
  const control = fittings(pivot)
  control.rod(metal, [0, 0, 0], [0, 0.114, 0], 0.017)
  control.box(0x15191b, 0, 0.125, 0, 0.124, 0.048, 0.048, 0.014)
  control.box(metal, 0.043, 0.125, 0, 0.006, 0.049, 0.049, 0.002, 1)
  // Knurled grip, indexed notch strip and the radio's coiled lead.
  for (let i = -6; i <= 6; i++) control.box(0x282a2b, i * 0.007, 0.125, 0, 0.002, 0.049, 0.049, 0.001)
  for (let i = 0; i < 18; i++)
    add(
      new T.TorusGeometry(0.008, 0.002, 5, 10).rotateY(Math.PI / 2),
      rubber,
      0.338 + i * 0.004,
      -0.626 - 0.009 * Math.sin(i * 0.184),
      -0.563,
    )
  for (let j = 0; j < 4; j++) {
    box(0x838783, 0.199 + j * 0.033, -0.638, -0.592, 0.027, 0.004, 0.016)
    box(rubber, 0.199 + j * 0.033, -0.635, -0.592, 0.015, 0.002, 0.003)
  }
  control.finish()
  finish()
  const updateGlass = cabFinishes(scene, map, left)
  const wiper = new T.Group(),
    blade = fittings(wiper)
  blade.rod(rubber, [0, 0, 0], [0, 0.553, 0], 0.005)
  blade.rod(metal, [0.011, 0, 0], [0.009, 0.514, 0], 0.002)
  blade.box(0x16191b, 0, 0.535, 0, 0.012, 0.502, 0.012)
  blade.finish()
  scene.add(wiper)
  wiper.position.set(0.059, -0.461, -1.175)
  function text(s: string, x: number, y: number, size: number, c = '#e9f2f3') {
    ctx.fillStyle = c
    ctx.font = '600 ' + size + 'px system-ui,sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(s, x, y)
  }
  function rect(c: string, x: number, y: number, w: number, h: number) {
    ctx.fillStyle = c
    ctx.fillRect(x, y, w, h)
  }
  function gauge(x: number, value: number, max: number, units: string) {
    ctx.save()
    ctx.translate(x, 132)
    const radius = 122
    for (const [r, c] of [
      [radius, '#687174'],
      [119, '#070a0c'],
      [110, modern ? '#bbdaae' : '#eee6c9'],
    ] as const) {
      ctx.fillStyle = c
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, 7)
      ctx.fill()
    }
    const ink = '#18242b'
    for (let i = 0; i <= 40; i++) {
      const a = (0.75 + (i * 1.5) / 40) * Math.PI
      ctx.save()
      ctx.rotate(a)
      rect(ink, 91, i % 5 ? -1 : -2, i % 5 ? 8 : 16, i % 5 ? 2 : 4)
      ctx.restore()
      if (i % 5 === 0) text(String((max * i) / 40), 72 * Math.cos(a), 72 * Math.sin(a) + 7, 17, ink)
    }
    text(units, 0, 56, 19, ink)
    ctx.rotate((0.75 + 1.5 * Math.min(1, value / max)) * Math.PI)
    rect('#ef5328', -16, -3, 111, 6)
    ctx.restore()
  }
  let last = ''
  function refresh(g: Service) {
    const t = g.train,
      v = Math.round(t.speed),
      bc = Math.round(t.pressure),
      n = notches[t.notch + 9]
    const stamp = [
      Math.ceil(g.dwell),
      Math.ceil(g.clearance),
      v,
      bc,
      n,
      g.limit,
      g.signal,
      g.ats,
      g.next,
      Math.floor(g.time),
      Math.round(g.remaining),
      t.grade.toFixed(1),
      g.score,
      g.phase,
    ].join('/')
    if (last === stamp) return
    last = stamp

    const cyan = '#80e3ff',
      amber = '#ffc470'
    rect('#303234', 0, 0, 1536, 264)
    if (modern) {
      rect('#16222c', 0, 0, 512, 264)
      ctx.save()
      ctx.translate(41, 44)
      ctx.scale(0.82, 0.82)
    }
    gauge(134, bc, 400, 'BC kPa')
    gauge(390, t.speed, local ? 80 : 160, 'km/h')
    if (modern) {
      ctx.restore()
      text('速度  ・  圧力計', 256, 32, 24, cyan)
    }
    rect('#0a1522', 528, 0, 483, 264)
    rect('#25435b', 528, 0, 483, 44)
    text(
      g.target.name +
        '   ' +
        (g.phase === 'dwell' ? Math.ceil(g.dwell) + ' s' : Math.round(g.remaining) + ' m'),
      769,
      33,
      29,
    )
    text(v + ' km/h   ' + n, 767, 119, 59, v > g.limit ? amber : cyan)
    text('BC ' + bc + '   ' + t.grade.toFixed(1) + '‰    ' + g.score + ' pt', 770, 176, 28)
    rect('#0a1522', 1036, 0, 500, 264)
    for (let i = 0; i < 10; i++) {
      rect('#86c786', 1058 + i * 46, 101, 42, 39)
      text(String(10 - i), 1079 + i * 46, 130, 22, '#173644')
      for (let j = 0; j < 4; j++) rect('#69995b', 1061 + i * 46, 151 + j * 15, 36, 8)
    }
    text('車両情報    5000形', 1284, 43, 27, cyan)
    text(
      (g.ats ? 'ATS 制動' : g.clearance < 500 ? '閉塞 ' + Math.ceil(g.clearance) + 'm' : g.protection) +
        '    ' +
        g.signal +
        '   ' +
        g.limit,
      771,
      242,
      29,
      g.ats || g.signal === 'R' ? '#ff856c' : g.signal === 'G' ? '#68f9ad' : amber,
    )
    text(
      (modern ? '次駅' : t.grade.toFixed(1) + ' ‰') +
        '   ' +
        (g.clearance < 500
          ? '先行 ' + Math.ceil(g.clearance) + 'm'
          : g.phase === 'done'
            ? '終点'
            : g.score + ' pt'),
      1284,
      230,
      25,
      amber,
    )
    map.needsUpdate = true
  }
  return (renderer: T.WebGLRenderer, g: Service, view: T.PerspectiveCamera, pitch: number, open: number) => {
    printSchedule(g)
    refresh(g)
    updateGlass(open)
    camera.projectionMatrix.copy(view.projectionMatrix)
    camera.projectionMatrixInverse.copy(view.projectionMatrixInverse)
    camera.rotation.x = -pitch
    wiper.rotation.z = rain ? -0.39 - 0.99 * Math.cos(g.time * 3.6) : -1.56
    pivot.rotation.x = 0.064 * g.train.notch
    sun.intensity = 0.38 + 1.9 * open
    sky.intensity = 1.08 + 0.65 * open
    const clear = renderer.autoClear
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(scene, camera)
    renderer.autoClear = clear
  }
}
