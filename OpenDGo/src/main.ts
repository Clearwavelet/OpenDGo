import { cockpit } from '../../vehicles/Cockpit'
import { dispatch } from './Dispatch'
import { schedule } from './Schedule'
import { departure } from './Departure'
import { skyDome } from './world/Sky'
import { RailAudio } from './RailAudio'
import { returnFrame, returnService } from './Direction'
import { cabCamera } from './world/CabCamera'
import { TilesManager } from './world/TilesManager'
import * as T from 'three'
import { loadRoute } from './Route'
import { Service, stopTolerance, type TourView } from './PhysicsEngine'
import { CabHUD } from './CabHUD'
import { stopSignal, loadVehicle } from './Vehicle'

function progress(step: number, label: string) {
  const meter = document.getElementById('meter') as HTMLProgressElement
  meter.value = step
  document.getElementById('steps')!.textContent = step + ' / ' + meter.max
  document.getElementById('phase')!.textContent = label
}

async function start() {
  await departure()
  progress(0, '读取线路目录')
  const stream = document.getElementById('stream')!
  const active = new Set<string>()
  let timer = 0
  function busy(source: string, loading: boolean) {
    clearTimeout(timer)
    if (loading) active.add(source)
    else active.delete(source)
    if (active.size) stream.hidden = false
    else
      timer = window.setTimeout(() => {
        stream.hidden = true
      }, 280)
  }
  T.DefaultLoadingManager.onStart = () => busy('textures', true)
  T.DefaultLoadingManager.onLoad = () => busy('textures', false)
  window.addEventListener('opendgo-streets', (event) => {
    busy('streets', (event as CustomEvent<boolean>).detail)
  })
  window.addEventListener('opendgo-chunk', () => {
    busy('section', true)
    busy('section', false)
  })
  const scene = new T.Scene()
  scene.background = new T.Color(0xcddce5)
  scene.fog = new T.FogExp2(0xd2e1ed, 0.00265)
  const camera = new T.PerspectiveCamera(53, 1, 0.15, 1150)
  const renderer = new T.WebGLRenderer({ antialias: true })
  document.body.append(renderer.domElement)
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6))
    renderer.setSize(innerWidth, innerHeight)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)
  const sun = new T.DirectionalLight(0xffefcf, 2.1)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  sun.castShadow = true
  sun.shadow.mapSize.set(1536, 1536)
  Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, near: 1, far: 230 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.045
  sun.shadow.bias = -0.00018
  scene.add(sun.target)
  const sky = new T.HemisphereLight(0xf5fbff, 0xd7d0ce, 1.55)
  const fill = new T.PointLight(0xffd69a, 0, 25, 1.45)
  scene.add(sun, sky, fill)
  const {
    routes,
    manifest,
    frame: baseFrame,
    length: baseLength,
    environment,
    metres,
    asset,
    tiles,
  } = await loadRoute(scene, renderer, progress)
  progress(3, '装载车辆与驾驶台')
  const { lighting, speed, cameraHeight } = manifest
  const query = new URLSearchParams(location.search)
  const outbound = manifest.direction ?? 'down'
  const direction =
    query.get('direction') === 'up' ? 'up' : query.get('direction') === 'down' ? 'down' : outbound
  const returning = direction !== outbound
  const end = manifest.stations.at(-1)!.m
  const physical = (d: number) => (returning ? Math.max(0, end - d) : d)
  const length = returning ? end : baseLength
  const frame = returning ? returnFrame(baseFrame, end, environment.reviewOffset) : baseFrame
  const limits = manifest.limits ?? [[0, speed]]
  const service = returning
    ? returnService(manifest.stations, limits)
    : { stations: manifest.stations, limits }
  const kind =
    manifest.id === 'odakyu' && !query.has('survey') && query.get('service') === 'express'
      ? 'express'
      : 'local'
  const stations = schedule(service.stations, kind)
  const pov = returning ? undefined : manifest.pov
  const vehicleId = new URLSearchParams(location.search).get('vehicle') ?? manifest.vehicle ?? '5000'
  const destination =
    (vehicleId === 'enoden' ? '' : kind === 'express' ? '急行  ' : '各停  ') + stations.at(-1)!.name
  const vehicle = await loadVehicle(scene, frame, length, vehicleId, destination)
  progress(4, '准备行车环境')
  const game = new Service(stations, service.limits)
  const leadCar =
    manifest.id === 'odakyu' && !query.has('survey')
      ? await loadVehicle(scene, frame, length, '3000', destination)
      : null
  if (leadCar) game.lead = dispatch(stations, service.limits)
  const signal = stopSignal(scene)
  const icon = document.createElement('canvas')
  icon.width = icon.height = 256
  const ctx = icon.getContext('2d')!
  ctx.translate(128, 128)
  ctx.rotate(Math.PI / 4)
  ctx.shadowColor = '#00bcff'
  ctx.shadowBlur = 14
  ctx.lineWidth = 7
  ctx.strokeStyle = '#009bff'
  ctx.fillStyle = '#96f3ff'
  for (const x of [-76, 0])
    for (const y of [-76, 0]) {
      ctx.fillRect(x, y, 76, 76)
      ctx.strokeRect(x, y, 76, 76)
    }
  const texture = new T.CanvasTexture(icon)
  texture.colorSpace = T.SRGBColorSpace
  const marker = new T.Sprite(
    new T.SpriteMaterial({
      map: texture,
      transparent: true,
      opacity: 0.72,
      depthTest: true,
      depthWrite: false,
    }),
  )
  scene.add(marker)
  const guides = [-stopTolerance, 0, stopTolerance].map((delta) => {
    const bar = new T.Mesh(
      new T.BoxGeometry(2.86, delta === 0 ? 0.065 : 0.045, delta === 0 ? 0.26 : 0.16),
      new T.MeshBasicMaterial({
        color: delta === 0 ? 0x007aff : 0x79d9ff,
        transparent: true,
        opacity: delta === 0 ? 0.99 : 0.73,
        depthTest: true,
        depthWrite: false,
        toneMapped: false,
      }),
    )
    scene.add(bar)
    return { bar, delta }
  })
  let guideTarget = -1
  let exterior = false,
    passenger = false
  const sunDirection = new T.Vector3(...(lighting?.sun ?? [-0.73, 1.14, -0.52])).normalize()
  const sunset = query.get('light') === 'sunset',
    weather = query.get('weather')
  const cloud = weather === 'rain' ? 0.86 : weather === 'fog' ? 0.65 : 0
  const horizon = new T.Color(sunset ? 0xffbd91 : 0xd2e1ed).lerp(new T.Color(0x9eadbb), cloud)
  if (sunset) sunDirection.setY(0.24).normalize()
  const rain = weather === 'rain' ? rainField(scene) : null
  if (scene.environment) {
    scene.background = null
    scene.add(skyDome(scene.environment, sunDirection, sunset, cloud, horizon))
    scene.environmentRotation.y = Math.atan2(sunDirection.z, sunDirection.x) - 0.103 * Math.PI * 2
  }
  sun.shadow.radius = 2
  const bounce = new T.PointLight(0xffdda9, 0, 15, 2)
  scene.add(bounce)
  const survey = new URLSearchParams(location.search).has('survey')
  const renderCab = cabCamera(renderer, camera, baseFrame, lighting?.portal)
  const maps = tiles
    ? new TilesManager(
        tiles,
        baseFrame,
        baseLength,
        scene,
        camera,
        renderer,
        manifest.wallAtlas ? asset(manifest.wallAtlas) : undefined,
        manifest.groundLayers ? asset(manifest.groundLayers) : undefined,
      )
    : undefined
  const el = (id: string) => document.getElementById(id)!
  document.title = 'OpenDGo · ' + manifest.title
  if (!maps) el('status').textContent = '离线'
  maps?.tiles.addEventListener('tiles-load-start', () => busy('tiles', true))
  maps?.tiles.addEventListener('tiles-load-end', () => busy('tiles', false))
  let failed = false
  maps?.tiles.addEventListener('load-model', () => {
    if (!failed) el('status').textContent = 'OpenDGo · 离线'
  })
  maps?.tiles.addEventListener('load-error', ({ url }) => {
    failed = true
    el('status').classList.add('error')
    el('status').textContent = '本地模型加载失败'
    console.error('Missing local tile', url)
  })
  let d = 0,
    paused = survey,
    last = performance.now()
  const seek = el('seek') as HTMLInputElement
  seek.max = String(length)
  const file = el('file') as HTMLInputElement
  const video = document.querySelector('video')!
  const review = el('compare')
  let index = 0
  const first = metres.findIndex((x) => x <= (pov?.limit ?? 0))
  const stop = pov?.forward ? metres.length - 1 : metres.indexOf(0)
  function showFrame(i: number) {
    if (!pov) return
    paused = true
    video.pause()
    index = T.MathUtils.clamp(i, first, stop)
    d = metres[index]
    const time = pov.start + index / pov.fps
    video.currentTime = time + pov.offset + 0.33 / pov.fps
    el('stamp').textContent =
      (pov.forward ? '对照 · ' : '上行 · ') +
      new Date(time * 1000).toISOString().slice(11, 19) +
      ' · ' +
      String(index % pov.fps).padStart(2, '0') +
      'f'
  }
  function atDistance() {
    const i = metres.findIndex((x) => (pov?.forward ? x >= d : x <= d))
    showFrame(i < 0 ? stop : i)
  }
  function closeReview() {
    d = game.train.distance
    video.pause()
    video.onerror = null
    review.hidden = true
    seek.max = String(length)
    URL.revokeObjectURL(video.src)
    video.removeAttribute('src')
    file.value = ''
  }
  file.onchange = () => {
    if (!pov) return
    const src = file.files?.[0]
    if (!src) return
    video.onloadedmetadata = () => {
      if (Math.abs(video.duration - pov.duration) > 1) {
        closeReview()
        el('status').classList.add('error')
        el('status').textContent = '请选择完整 ' + pov.file
        return
      }
      seek.max = String(pov.limit)
      review.hidden = false
      if (d === 0) showFrame(first)
      else atDistance()
    }
    video.onerror = () => {
      closeReview()
      el('status').classList.add('error')
      el('status').textContent = '视频无法解码'
    }
    video.src = URL.createObjectURL(src)
  }
  el('prev').onclick = () => showFrame(index - 1)
  el('next').onclick = () => showFrame(index + 1)
  seek.oninput = () => {
    d = seek.valueAsNumber
    if (!review.hidden) atDistance()
  }
  function toggle() {
    if (!review.hidden) {
      if (index === stop) showFrame(first)
    }
    paused = !paused
    if (!review.hidden) {
      if (paused) video.pause()
      else void video.play()
    }
  }
  el('pause').onclick = toggle
  el('restart').onclick = () => {
    if (!review.hidden) {
      showFrame(first)
      return
    }
    game.startAt(game.origin)
    d = game.train.distance
    paused = false
  }
  function chooseView(seat: TourView) {
    exterior = passenger = false
    if (seat === 'manual' && game.tour !== 'manual' && game.train.notch > 0) game.set(0)
    game.tour = seat
  }
  const hud = new CabHUD(
    game,
    vehicleId,
    () => {
      passenger = false
      exterior = !exterior
    },
    toggle,
    () => el('restart').click(),
    chooseView,
  )
  const drawCab = cockpit(vehicleId, weather === 'rain', sunset)
  let cabOn = query.get('cockpit') !== 'off'
  const cabButton = el('cockpit')
  function setCab(on: boolean) {
    cabOn = on
    cabButton.textContent = on ? '展望 C' : '驾驶室 C'
    const url = new URL(location.href)
    url.searchParams.set('cockpit', on ? 'on' : 'off')
    history.replaceState(null, '', url)
  }
  setCab(cabOn)
  cabButton.onclick = () => {
    const windowSeat = game.tour === 'left' || game.tour === 'right'
    const fromRoom = passenger || exterior || windowSeat
    if (windowSeat) chooseView('cab')
    exterior = passenger = false
    setCab(fromRoom || !cabOn)
  }
  const roomButton = el('saloon')
  roomButton.hidden = !['5000', '3000', 'enoden'].includes(vehicleId)
  roomButton.onclick = () => {
    passenger = !passenger
    exterior = false
    el('settings').removeAttribute('open')
  }
  const credit = el('credit') as HTMLAnchorElement
  credit.textContent = manifest.credit ?? ''
  credit.hidden = !manifest.credit
  if (manifest.sources) credit.href = asset(manifest.sources)
  const select = el('routes') as HTMLSelectElement
  for (const route of routes) select.add(new Option('线路 · ' + (route.title ?? route.id), route.id))
  select.hidden = routes.length < 2
  select.value = manifest.id
  select.onchange = () => {
    const url = new URL(location.href)
    url.searchParams.set('route', select.value)
    url.searchParams.delete('service')
    url.searchParams.delete('vehicle')
    url.searchParams.delete('direction')
    url.searchParams.set('seat', game.tour)
    location.assign(url)
  }
  const railAudio = new RailAudio(el('sound'))
  const dir = el('direction') as HTMLSelectElement
  for (const value of ['up', 'down']) {
    const stops = manifest.stations
    const [a, b] = value === outbound ? [stops[0], stops.at(-1)!] : [stops.at(-1)!, stops[0]]
    dir.add(new Option((value === 'up' ? '上行' : '下行') + ' · ' + a.name + ' → ' + b.name, value))
  }
  dir.value = direction
  const seat = query.get('seat')
  if (seat === 'left' || seat === 'right' || seat === 'cab') chooseView(seat)
  dir.onchange = () => {
    const url = new URL(location.href)
    url.searchParams.set('direction', dir.value)
    url.searchParams.set('seat', game.tour)
    location.assign(url)
  }
  el('home').onclick = () => location.assign(location.pathname)
  hud.bindProgress(
    game,
    (kind === 'local' ? '' : kind + '_') + manifest.id + '_' + vehicleId + (returning ? '_return' : ''),
    (pause) => {
      paused = pause
      exterior = passenger = false
      d = game.train.distance
    },
  )
  window.onkeydown = (e) => {
    if (survey) return
    if (e.code === 'KeyP' && pov && !e.repeat) {
      if (review.hidden) file.click()
      else closeReview()
      return
    }
    if (!review.hidden) {
      if (['ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault()
        if (e.code === 'Space') toggle()
        else showFrame(index + (e.code === 'ArrowRight' ? 1 : -1))
      }
      return
    }
    if (e.target instanceof HTMLSelectElement) return
    const delta = ({ KeyW: 1, ArrowUp: 1, KeyS: -1, ArrowDown: -1 } as Record<string, number>)[e.code]
    if (delta) {
      e.preventDefault()
      if (!paused) {
        if (game.tour !== 'manual') chooseView('manual')
        game.handle(e.code)
      }
      return
    }
    if (e.code === 'Space') e.preventDefault()
    if (e.repeat) return
    if (e.code === 'Space') hud.horn()
    if (e.code === 'KeyR' && !paused) game.correct()
    if (e.code === 'KeyE') {
      chooseView('manual')
      game.set(-9)
    }
    if (e.code === 'KeyC') cabButton.click()
    if (e.code === 'KeyV') el('view').click()
    if (e.code === 'KeyI' && !roomButton.hidden) roomButton.click()
    if (e.code === 'Escape') toggle()
    if (e.code === 'Enter' && game.phase === 'emergency') {
      e.preventDefault()
      game.retry()
    }
  }
  progress(5, '渲染起点区块')
  let firstFrame = true
  renderer.setAnimationLoop((now) => {
    const dt = Math.max(0, Math.min(0.08, (now - last) / 1000))
    last = now
    const inspecting = !review.hidden || survey
    const reverse = inspecting && !!pov && !pov.forward
    if (pov && !review.hidden && !paused) {
      index = T.MathUtils.clamp(
        Math.floor((video.currentTime - pov.start - pov.offset) * pov.fps),
        first,
        stop,
      )
      d = metres[index]
      el('stamp').textContent =
        (pov.forward ? '对照 · ' : '上行 · ') +
        new Date((pov.start + index / pov.fps) * 1000).toISOString().slice(11, 19) +
        ' · ' +
        String(index % pov.fps).padStart(2, '0') +
        'f'
      if (index === stop) showFrame(stop)
    }
    hud.root.hidden = inspecting
    document.body.classList.toggle('driving', !inspecting)
    if (!inspecting) {
      if (!paused) game.advance(dt, (m) => frame(m).forward.y)
      d = Math.min(length, game.train.distance)
      game.train.grade = 1000 * Math.tan(Math.asin(frame(d).forward.y))
      hud.update(game, paused, exterior)
    }
    const blocked = Number.isFinite(game.block)
    signal(
      frame(Math.min(length, blocked ? game.block : game.target.m + 4)),
      blocked ? 'R' : game.signal,
      !inspecting && Math.min(game.clearance, game.remaining) < 700,
    )
    leadCar?.(game.leader, !inspecting && game.leader - d < 850, camera, true)
    const worldM = physical(d)
    const daylight = lighting ? T.MathUtils.smoothstep(worldM, ...lighting.daylight) : 1
    sun.intensity = 0.35 + 2.48 * daylight
    const hall = lighting ? 1 - T.MathUtils.smoothstep(worldM, ...lighting.hall) : 0
    sky.intensity = 1.03 + 0.72 * hall + 0.48 * daylight
    sky.color.set(0xd8e8ff).lerp(new T.Color(0xffebc9), hall)
    fill.position.copy(frame(d + (reverse ? -9 : 9)).at(0.7, 5.65))
    fill.intensity = hall * 3 + (1 - daylight) * 5
    const cover = (lighting?.tunnels ?? []).reduce(
      (v, [a, b]) =>
        Math.max(
          v,
          T.MathUtils.smoothstep(worldM, a - 8, a + 28) * (1 - T.MathUtils.smoothstep(worldM, b - 32, b + 4)),
        ),
      0,
    )
    railAudio.update(game, paused || inspecting, cover)
    // Fade outdoor irradiance under the roof. Warm reflected light follows the cab.
    const openSky = (1 - cover) * daylight * (1 - 0.8 * hall)
    scene.environmentIntensity = 0.055 + 0.44 * openSky
    sky.groundColor.set(0x887e73).lerp(new T.Color(0x565451), cover)
    sky.color.lerp(new T.Color(0xa0c8ff), openSky * 0.55)
    sun.color.set(sunset ? 0xff9952 : 0xffecd2)
    sun.intensity *= (1 - cloud) * (sunset ? 0.8 : 1)
    sky.intensity *= 1 - openSky * (cloud * 0.21 + (sunset ? 0.24 : 0))
    scene.environmentIntensity *= 1 - openSky * (cloud * 0.35 + (sunset ? 0.32 : 0))
    bounce.position.copy(frame(d).at(0, 3.9))
    bounce.intensity = 1.5 * hall + 5 * cover
    sun.intensity *= 1 - cover
    sky.intensity *= 1 - 0.82 * cover
    fill.intensity += 8 * cover
    if (scene.fog instanceof T.FogExp2) {
      scene.fog.color.copy(horizon).lerp(new T.Color(0x11131a), cover)
      scene.fog.density = T.MathUtils.lerp(
        weather === 'fog' ? 0.009 : weather === 'rain' ? 0.0045 : 0.00265,
        0.00665,
        cover,
      )
    }
    const inRoom = passenger && !inspecting
    const roomLabel = inRoom ? '返回 I' : '客室 I'
    if (roomButton.textContent !== roomLabel) roomButton.textContent = roomLabel
    const side =
      !inRoom && !inspecting && !exterior ? (game.tour === 'left' ? -1 : game.tour === 'right' ? 1 : 0) : 0
    const inside = !inRoom && cabOn && !inspecting && !exterior && !side
    const pitch = T.MathUtils.degToRad(10)
    const fov = inRoom
      ? 72
      : inside
        ? Math.max(65, T.MathUtils.radToDeg(2 * Math.atan(0.79 / camera.aspect)))
        : side
          ? 62
          : inspecting
            ? (pov?.verticalFov ?? 53)
            : 53
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    const eye = (m: number) => {
      m = T.MathUtils.clamp(m, 0, length)
      const [x, y] = reverse ? (environment.reviewOffset?.(m) ?? [0, 0]) : [0, 0]
      return frame(m).at(x, y + (reverse ? (pov?.height ?? cameraHeight) : cameraHeight))
    }
    const m = reverse && pov ? d + pov.cameraShift : d
    camera.position.copy(eye(m))
    if (!reverse && game.train.distance > length)
      camera.position.addScaledVector(frame(length).forward, game.train.distance - length)
    const heading = reverse
      ? eye(m - 3)
          .sub(eye(m + 3))
          .normalize()
      : frame(Math.min(d, length - 6) + 3).forward
    // Snap the shadow centre in light space to avoid swimming as the cab moves.
    const target = frame(T.MathUtils.clamp(d + (reverse ? -30 : 30), 0, length)).center
    const lightDir = sunDirection
    const across = lightDir.clone().cross(T.Object3D.DEFAULT_UP).normalize()
    const vertical = across.clone().cross(lightDir)
    const step = 88 / 1536
    for (const axis of [across, vertical]) {
      const along = axis.dot(target)
      target.addScaledVector(axis, Math.round(along / step) * step - along)
    }
    sun.target.position.copy(target)
    sun.position.copy(target).addScaledVector(lightDir, 112)
    camera.lookAt(
      camera.position
        .clone()
        .addScaledVector(heading, 30)
        .add(new T.Vector3(0, reverse && pov?.pitch != null ? 30 * Math.tan(pov.pitch) : -0.92, 0)),
    )
    if (inside) {
      camera.position.addScaledVector(frame(m).right, vehicleId === 'enoden' ? -0.48 : -0.61)
      camera.position.addScaledVector(frame(m).forward, -1.32)
      camera.lookAt(camera.position.clone().add(heading))
      camera.rotateX(-pitch)
    }
    if (!reverse) {
      const shake = Math.min(1, game.train.speed / 80) * 0.003
      camera.position.y += shake * (Math.sin((2 * Math.PI * d) / 1.25) + 0.45 * Math.sin(d * 11))
    }
    if (side) {
      const p = frame(Math.max(0, d - 4.5))
      const seat = p.at(side * 1.06, 2.19)
      if (d < 4.5) seat.addScaledVector(p.forward, d - 4.5)
      camera.position.copy(seat)
      camera.lookAt(
        seat
          .clone()
          .addScaledVector(p.right, side * 10)
          .addScaledVector(p.forward, 3.1)
          .addScaledVector(T.Object3D.DEFAULT_UP, -0.85),
      )
    }
    const cabinLayer = vehicle(d, !inspecting && exterior, camera, false, inRoom ? 2 : side)
    camera.updateMatrixWorld()
    const guideVisible =
      !inRoom && !inspecting && game.tour === 'manual' && game.remaining <= 300 && game.remaining >= -30
    marker.visible = guideVisible && !exterior && game.remaining > 0
    for (const { bar, delta } of guides) {
      bar.visible = guideVisible
      if (guideTarget === game.target.m) continue
      const at = game.target.m + delta,
        s = T.MathUtils.clamp(at, 0, length),
        pose = frame(s)
      bar.position.copy(pose.at(0, 0.085)).addScaledVector(pose.forward, at - s)
      bar.lookAt(bar.position.clone().add(pose.forward))
    }
    guideTarget = game.target.m
    if (marker.visible) {
      marker.position.copy(frame(game.target.m).at(0, 2.45))
      marker.scale.setScalar(Math.min(2.8, 0.54 + game.remaining * 0.038))
    }
    let operation
    if (!inspecting) {
      operation = { target: game.target.m, dwell: game.phase === 'dwell' ? game.dwell : 0 }
    } else if (pov?.forward) {
      // The same stopping distance may cover many seconds of a passing movement.
      const t = survey ? Number(seek.dataset.povTime) : pov.start + index / pov.fps
      const stop = stations.find((s) => s.signalOnly && Math.abs(s.m - d) < 1)
      if (stop && stop.dwell && stop.due != null) {
        const dwell = stop.due + stop.dwell + (pov.departure ?? pov.start) - t
        if (dwell > 0 && dwell <= stop.dwell) operation = { target: stop.m, dwell }
      }
    }
    if (returning && operation) operation.target = physical(game.target.m)
    environment(worldM, {
      ...(operation ?? { target: -1, dwell: 0 }),
      time: game.time,
      sign: returning ? -1 : 1,
      lead: Number.isFinite(game.leader) ? physical(game.leader) : Infinity,
      size: vehicleId === 'enoden' ? 50 : vehicleId === '3000' ? 160 : 200,
    })
    if (maps) {
      maps.tiles.group.visible = cover < 0.98
      if (maps.tiles.group.visible) maps.update()
    }
    seek.value = String(d)
    el('distance').textContent =
      (d / 1000).toFixed(3) +
      ' / ' +
      (reverse && pov ? (pov.limit / 1000).toFixed(2) : (length / 1000).toFixed(2)) +
      ' km'
    el('speed').textContent = paused
      ? '0'
      : inspecting && pov
        ? String(
            Math.round(
              (Math.abs(metres[Math.max(0, index - 6)] - metres[Math.min(stop, index + 6)]) *
                (pov?.fps ?? 0) *
                3.6) /
                12,
            ),
          )
        : String(speed)
    el('pause').textContent = d >= length ? '再出发' : paused ? '继续' : '暂停'
    rain?.(camera.position, game.time, openSky)
    renderCab(scene, dt, cabinLayer, inside && weather === 'rain' ? game.time : -1, pitch)
    hud.root.classList.toggle('inside', inside)
    if (inside) drawCab(renderer, game, camera, pitch, openSky)
    if (firstFrame) {
      firstFrame = false
      progress(6, '准备就绪')
      requestAnimationFrame(() => {
        document.body.classList.remove('booting')
        el('boot').remove()
      })
    }
  })
}
start().catch((error) => {
  console.error(error)
  document.getElementById('retry')!.hidden = false
  document.getElementById('phase')!.textContent = '加载失败 · ' + error.message
})

function rainField(scene: T.Scene) {
  const points = new Float32Array(6 * 1100)
  for (let i = 0; i < points.length; i += 6) {
    points[i] = Math.random() * 40 - 20
    points[i + 3] = points[i] + 0.035
    points[i + 2] = points[i + 5] = Math.random() * 40 - 20
  }
  const geo = new T.BufferGeometry()
  const attr = new T.BufferAttribute(points, 3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position', attr)
  const rain = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({ color: 0xd8e9fa, transparent: true, depthWrite: false }),
  )
  rain.frustumCulled = false
  scene.add(rain)
  return (eye: T.Vector3, time: number, open: number) => {
    rain.visible = open > 0.05
    if (!rain.visible) return
    rain.material.opacity = 0.28 * open
    rain.position.copy(eye)
    for (let i = 0; i < points.length; i += 6) {
      points[i + 1] = 9 - ((i * 1.618 + time * 12) % 16)
      points[i + 4] = points[i + 1] - 0.29
    }
    attr.needsUpdate = true
  }
}
