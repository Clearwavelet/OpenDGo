import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { localCar } from '../../vehicles/enoden'
import { consist } from '../../vehicles/odakyu'
import type { Frame } from './Route'
export async function loadVehicle(
  scene: T.Scene,
  frame: Frame,
  length: number,
  id: string,
  destination: string,
) {
  if (!/^[A-Za-z0-9_-]+$/.test(id)) throw Error('车辆 ID 无效')
  const built = id === '5000' || id === '3000'
  const cars =
    id === 'enoden'
      ? Array.from({ length: 4 }, (_, i) => localCar(destination, i))
      : built
        ? consist(id, destination)
        : [(await new GLTFLoader().loadAsync('./vehicles/' + id + '/model.glb')).scene]
  scene.add(...cars)
  const interior = new T.Scene()
  interior.add(new T.HemisphereLight(0xfff6e3, 0xb6c2ce, 1.38))
  interior.environment = scene.environment
  interior.environmentIntensity = 0.21
  const rooms = cars.map((c) => c.getObjectByName('saloon'))
  const at = (m: number, x = 0, y = 0) => {
    const s = Math.max(0, Math.min(m, length)),
      f = frame(s)
    return f.at(x, y + 0.93).addScaledVector(f.forward, m - s)
  }
  return (d: number, exterior: boolean, camera: T.Camera, traffic = false, seat = 0) => {
    const layer = seat && rooms[0] ? interior : scene
    if (cars[0].parent !== layer) layer.add(cars[0])
    cars.forEach((car, i) => {
      const m = d - (id === 'enoden' ? 6.3 + i * 12.6 : built ? 10 + i * 20 : 0)
      car.visible =
        (exterior || (seat !== 0 && i === 0 && !!rooms[i])) &&
        (!traffic || m <= length) &&
        (i === 0 || m >= 0)
      if (!car.visible) return
      car.position.copy(at(m))
      car.lookAt(at(m + 3))
      if (rooms[i]) rooms[i]!.visible = !traffic || camera.position.distanceToSquared(car.position) < 120 ** 2
      if (i === 0 && seat && rooms[i]) {
        const local = id === 'enoden',
          floor = local ? 0.26 : 1.19
        const view = (x: number, y: number, z: number) => car.localToWorld(new T.Vector3(x, y + floor, z))
        if (seat === 2) {
          camera.position.copy(view(-0.22, 1.49, local ? 3.84 : 7.18))
          camera.lookAt(view(0.24, 1.03, -2))
        } else {
          const z = local ? 1.08 : 3.94
          camera.position.copy(view(-seat * 0.81, 1.32, z))
          camera.lookAt(view(-seat * 3.1, 1.14, z + 0.29))
        }
      }
      if (i && i === cars.length - 1) car.rotateY(Math.PI)
    })
    if (exterior && !traffic) {
      camera.position.copy(at(d + 5.8, 1.72, 2.26))
      camera.lookAt(at(d - 0.55, 0, 1.93))
    }
    return layer === interior ? interior : undefined
  }
}
export function stopSignal(scene: T.Scene) {
  const group = new T.Group()
  const steel = new T.MeshStandardMaterial({ color: 0x242b34 })
  const pole = new T.Mesh(new T.CylinderGeometry(0.07, 0.1, 6.3), steel)
  pole.position.y = 1.35
  group.add(pole)
  const body = new T.Mesh(new T.CapsuleGeometry(0.29, 1.1), steel)
  body.position.y = 4.4
  group.add(body)
  const bulbs = ['G', 'Y', 'R', 'YY'].map((key, i) => {
    const light = new T.Mesh(new T.SphereGeometry(0.13, 16, 12), new T.MeshBasicMaterial())
    light.position.set(0, 4.96 - i * 0.37, -0.26)
    group.add(light)
    return { light, key }
  })
  scene.add(group)
  return (frame: ReturnType<Frame>, aspect: string, visible: boolean) => {
    group.visible = visible
    group.position.copy(frame.at(-1.75, 0.9))
    group.lookAt(group.position.clone().add(frame.forward))
    for (const { light, key } of bulbs) {
      light.material.color.setHex(
        aspect === key || (aspect === 'YY' && key === 'Y')
          ? key === 'G'
            ? 0x24ff77
            : key === 'R'
              ? 0xff2626
              : 0xffbf00
          : 0x10151c,
      )
    }
  }
}
