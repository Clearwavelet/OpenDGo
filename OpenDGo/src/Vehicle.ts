import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { localCar } from '../../vehicles/enoden'
import { consist } from '../../vehicles/odakyu'
import type { Frame } from './Route'
export async function loadVehicle(scene: T.Scene, frame: Frame, length: number, id: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(id)) throw Error('车辆 ID 无效')
  const built = id === '5000' || id === '3000'
  const cars =
    id === 'enoden'
      ? [localCar(), localCar(), localCar(), localCar()]
      : built
        ? consist(id)
        : [(await new GLTFLoader().loadAsync('./vehicles/' + id + '/model.glb')).scene]
  scene.add(...cars)
  const at = (m: number, x = 0, y = 0) => {
    const s = Math.max(0, Math.min(m, length)),
      f = frame(s)
    return f.at(x, y + 0.93).addScaledVector(f.forward, m - s)
  }
  return (d: number, exterior: boolean, camera: T.Camera, traffic=false) => {
    cars.forEach((car, i) => {
      const m = d - (id === 'enoden' ? 6.3 + i * 12.6 : built ? 10 + i * 20 : 0)
      car.visible = exterior && (!traffic || m<=length) && (i === 0 || m >= 0)
      if (!car.visible) return
      car.position.copy(at(m))
      car.lookAt(at(m + 3))
      if (i && i === cars.length - 1) car.rotateY(Math.PI)
    })
    if (exterior && !traffic) {
      camera.position.copy(at(d + 13, 2.1, 3.14))
      camera.lookAt(at(d - 1.5, 0, 1.87))
    }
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
