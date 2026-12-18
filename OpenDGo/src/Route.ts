import { localCar } from '../../vehicles/enoden'
import { basicTrack } from './BasicTrack'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

type Station = {
  code: string
  name: string
  m: number
  due?: number
  dwell?: number
  signalOnly?: boolean
}
type Pov = {
  departure?: number
  forward?: boolean
  file: string
  metres: string
  duration: number
  start: number
  fps: number
  offset: number
  limit: number
  from: number
  to: number
  cameraShift: number
  verticalFov?: number
  height?: number
  pitch?: number
}
type Manifest = {
  version: 1
  direction?: 'up' | 'down'
  groundLayers?: string
  wallAtlas?: string
  id: string
  title: string
  alignment: string
  stations: Station[]
  limits?: number[][]
  speed: number
  cameraHeight: number
  tiles?: string
  enhancedTiles?: string
  defaultBuildings?: 'local' | 'base'
  sources?: string
  credit?: string
  models?: string[]
  vehicle?: string
  scenery?: string
  gauge?: number
  pov?: Pov
  lighting?: {
    tunnels?: [number, number][]
    portal: number
    daylight: [number, number]
    hall: [number, number]
    sun: [number, number, number]
  }
}
export type Frame = ReturnType<typeof makeFrame>
function makeFrame(curve: T.CatmullRomCurve3, length: number) {
  const point = (m: number) => curve.getPointAt(T.MathUtils.clamp(m / length, 0, 1))
  return (d: number) => {
    const center = point(d)
    const forward = curve.getTangentAt(T.MathUtils.clamp(d / length, 0, 1))
    const right = forward.clone().cross(T.Object3D.DEFAULT_UP).normalize()
    const at = (x: number, y: number) =>
      center.clone().addScaledVector(right, x).addScaledVector(T.Object3D.DEFAULT_UP, y)
    return { center, forward, right, at }
  }
}
async function json<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) throw Error('无法读取 ' + url)
  return res.json()
}
export async function loadRoute(
  scene: T.Scene,
  renderer: T.WebGLRenderer,
  progress: (step: number, label: string) => void,
) {
  const query = new URLSearchParams(location.search)
  const registry = await json<{
    default: string
    routes: { id: string; title?: string; scene?: boolean }[]
  }>('./routes/index.json')
  const id = query.get('route') ?? registry.default
  const entry = registry.routes.find((item) => item.id === id)
  if (!entry || !/^[A-Za-z0-9_-]+$/.test(id)) throw Error('未安装此线路')
  const base = new URL('./routes/' + id + '/', location.href).href
  const asset = (path: string) => {
    const url = new URL(path, base)
    if (!url.href.startsWith(base)) throw Error('资源路径超出线路包')
    return url.href
  }
  const manifest = await json<Manifest>(asset('route.json'))
  const { stations, speed, cameraHeight, pov } = manifest
  if (manifest.version !== 1 || manifest.id !== id || stations.length < 2 || !(speed > 0 && cameraHeight > 0))
    throw Error('线路包版本或参数无效')
  progress(1, manifest.title + ' · 读取线位')
  const coords = await json<number[][]>(asset(manifest.alignment))
  if (coords.length < 2 || coords.some((p) => p.length !== 3 || !p.every(Number.isFinite)))
    throw Error('无效的 XYZ 轨迹')
  const curve = new T.CatmullRomCurve3(coords.map((p) => new T.Vector3().fromArray(p)))
  curve.arcLengthDivisions = 16000
  const length = curve.getLength()
  if (
    !(length > 1) ||
    stations.some(
      (s, i) => !Number.isFinite(s.m) || s.m < 0 || s.m > length || (i > 0 && s.m <= stations[i - 1].m),
    )
  )
    throw Error('车站里程超出轨迹或顺序错误')
  const frame = makeFrame(curve, length)
  progress(2, '加载站台与沿线建筑')
  let environment: ((m: number, operation?: { target: number; dwell: number }) => void) & {
    reviewOffset?: (m: number) => number[]
  } = () => {}
  // Only locally installed, explicitly trusted packages can run a procedural scenery module.
  if (entry.scene) {
    const plugin = await import(/* @vite-ignore */ asset('scene.js'))
    const fleet = Promise.all(
      ['sedan', 'minivan', 'wagon', 'van', 'blue'].map(async (name) => {
        try {
          return (await new GLTFLoader().loadAsync(new URL('./traffic/' + name + '.glb', location.href).href))
            .scene
        } catch (error) {
          console.warn('Vehicle unavailable', name, error)
          return null
        }
      }),
    )
    environment = plugin.mount(T, { mergeGeometries }, base, scene, {
      frame,
      length,
      manifest,
      fleet,
      car: manifest.vehicle === 'enoden' ? localCar : undefined,
      data: manifest.scenery ? await json(asset(manifest.scenery)) : undefined,
    })
    // Traffic models are shared across sections. Upload once before the first drive.
    progress(2, '准备道路车辆贴图')
    const textures = new Set<T.Texture>()
    for (const model of await fleet) {
      model?.traverse((part) => {
        if (!(part instanceof T.Mesh)) return
        for (const material of [part.material].flat())
          for (const value of Object.values(material)) if (value instanceof T.Texture) textures.add(value)
      })
    }
    let uploaded = 0
    for (const texture of textures) {
      const img = texture.image
      if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap && img.width > 1024) {
        try {
          texture.image = await createImageBitmap(img, { resizeWidth: 1024, resizeQuality: 'high' })
          texture.needsUpdate = true
        } catch {
          /* Keep the original bitmap on browsers without resize support. */
        }
      }
      renderer.initTexture(texture)
      progress(2, '道路车辆贴图 · ' + ++uploaded + ' / ' + textures.size)
    }
  }
  if (manifest.gauge !== undefined) basicTrack(scene, frame, length, manifest.gauge)
  const loader = new GLTFLoader()
  for (const file of manifest.models ?? []) scene.add((await loader.loadAsync(asset(file))).scene)
  const metres = pov ? await json<number[]>(asset(pov.metres)) : []
  if (pov && (!stations[pov.from] || !stations[pov.to] || !metres.includes(0) || pov.fps <= 0))
    throw Error('POV 标定无效')
  const tiles =
    ((query.get('buildings') ?? manifest.defaultBuildings) === 'local' && manifest.enhancedTiles) ||
    manifest.tiles
  return {
    routes: registry.routes,
    manifest,
    frame,
    length,
    environment,
    metres,
    asset,
    tiles: tiles ? asset(tiles) : undefined,
  }
}
