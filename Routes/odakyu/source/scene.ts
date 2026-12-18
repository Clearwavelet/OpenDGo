import type { Fleet } from '../../../route-sdk/railway/Traffic'
import { landmarks } from '../../../route-sdk/railway/Landmarks'
import { trackLanes } from '../../../route-sdk/railway/Envelope'
import obs from './data/pov-observations.json'
import { streets } from '../../../route-sdk/railway/Streets'
import index from './data/streets.json'
import { streetDetails } from './data/streetDetails'
import * as T from 'three'
import { buildTrack, reviewOffset, frame, length, legacyLength, distance, plan } from './track/TrackBuilder'
import { buildNearScene } from './track/NearScene'
import { createEnvironment, texture } from './world/Environment'
import { corridor } from '../../../route-sdk/railway/Corridor'
import { ground, shield } from './data/extension'
import { asset } from './assets'

export function mount(scene: T.Scene, { fleet }: { fleet: Fleet }) {
  const lanes = trackLanes(plan)
  const updateLandmarks = landmarks(scene, frame, obs.landmarks, obs.screens, (m) => lanes(m)[3][0])
  const rails = buildTrack()
  rails.traverse((obj) => (obj.receiveShadow = true))
  const city = buildNearScene(frame, legacyLength)
  scene.add(rails, city)
  const foliage = texture('foliage.webp')
  const nature = createEnvironment(scene, foliage)
  const updateStreets = streets(scene, {
    fleet,
    ...index,
    ...streetDetails,
    frame,
    foliage,
    url: new URL('../streets/', asset('')).href,
  })
  const gravel = new T.TextureLoader().load(asset('rocky_gravel.jpg'))
  gravel.colorSpace = T.SRGBColorSpace
  gravel.wrapS = gravel.wrapT = T.RepeatWrapping
  gravel.repeat.set(1.45, 0.86)
  const concrete = texture('concrete_wall_004.jpg')
  concrete.wrapS = concrete.wrapT = T.RepeatWrapping
  const update = corridor(scene, {
    aerialGround: true,
    end: length + 120,
    gravel,
    concrete,
    shield: shield.map((p) => p.map(distance)),
    frame(s) {
      const f = frame(Math.min(s, length))
      if (s > length) f.center.addScaledVector(f.forward, s - length)
      return f
    },
    ...plan,
    ground(s, x) {
      const row = ground[Math.min(ground.length - 1, Math.round(s / 20))]
      return row[x <= -60 ? 1 : x <= -30 ? 2 : x < -10 ? 3 : x < 10 ? 4 : x < 30 ? 5 : x < 60 ? 6 : 7] - 36
    },
  })
  return Object.assign(
    (s: number) => {
      rails.visible = city.visible = s < legacyLength + 700
      updateLandmarks(s)
      nature(s)
      updateStreets(s)
      update(s)
    },
    { reviewOffset },
  )
}
export { setAssetBase } from './assets'
