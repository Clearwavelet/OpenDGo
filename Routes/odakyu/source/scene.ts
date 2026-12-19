import { plantTiles } from '../../../route-sdk/railway/Understory'
import type { Fleet } from '../../../route-sdk/railway/Traffic'
import { landmarks } from '../../../route-sdk/railway/Landmarks'
import { trackLanes } from '../../../route-sdk/railway/Envelope'
import obs from './data/pov-observations.json'
import { streets } from '../../../route-sdk/railway/Streets'
import index from './data/streets.json'
import { streetDetails } from './data/streetDetails'
import * as T from 'three'
import { buildTrack, reviewOffset, frame, length, legacyLength, distance, plan } from './track/TrackBuilder'
import { gate, type Operation } from '../../../route-sdk/railway/Crossing'
import { buildNearScene, crossings } from './track/NearScene'
import { createEnvironment, texture } from './world/Environment'
import { corridor } from '../../../route-sdk/railway/Corridor'
import { ground, shield } from './data/extension'
import { asset } from './assets'

export function mount(scene: T.Scene, { fleet, data }: { fleet: Fleet; data?: unknown }) {
  const lanes = trackLanes(plan)
  const walls = new T.TextureLoader().load(asset('walls.png'))
  const updateLandmarks = landmarks(scene, frame, obs.landmarks, obs.screens, (m) => lanes(m)[3][0], walls)
  const chips = new T.TextureLoader().load(asset('chips.png'))
  chips.wrapS = chips.wrapT = T.RepeatWrapping
  chips.repeat.set(1.65, 0.72)
  const rails = buildTrack(chips)
  rails.traverse((obj) => (obj.receiveShadow = true))
  const city = buildNearScene(frame, legacyLength, walls)
  scene.add(rails, city)
  const foliage = texture('foliage.webp')
  const plants = plantTiles(scene, data as number[][])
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
    chips,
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
  const gates = crossings.flatMap((m) =>
    [-1, 1].map((side) => {
      const x = m < 1000 ? (side < 0 ? (m === 578 ? -8 : -4) : 8) : side < 0 ? -3.4 : 7.6
      const f = frame(m)
      const lamps = city.children.filter(
        (o) => o.userData.crossing && o.position.distanceTo(f.at(x, 3.85)) < 10,
      )
      const phases = lamps.map((o) => Number(o.position.clone().sub(f.at(x, 3.85)).dot(f.right) > 0))
      return gate(
        scene,
        (s, x, y) => frame(s).at(x, y),
        m,
        side,
        x,
        m === 578 ? 9 : 3.7,
        1.93,
        undefined,
        (phase) => lamps.forEach((lamp, i) => (lamp.children[1].visible = phase === phases[i])),
      )
    }),
  )
  return Object.assign(
    (s: number, op?: Operation) => {
      for (const updateGate of gates) updateGate(s, op)
      rails.visible = city.visible = s < legacyLength + 700
      updateLandmarks(s)
      plants(s)
      nature(s)
      updateStreets(s)
      update(s)
    },
    { reviewOffset },
  )
}
export { setAssetBase } from './assets'
