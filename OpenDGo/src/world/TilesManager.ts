import * as T from 'three'
import { TilesRenderer } from '3d-tiles-renderer'
import type { Frame } from '../Route'

import { WindowBatch } from '../../../route-sdk/railway/Windows'
import { facadeMaterial } from '../../../route-sdk/railway/Facade'
import { dressWalls, dressRoof } from '../../../route-sdk/railway/Buildings'
export class TilesManager {
  readonly tiles: TilesRenderer
  constructor(
    url: string,
    frame: Frame,
    length: number,
    scene: T.Scene,
    private camera: T.PerspectiveCamera,
    private renderer: T.WebGLRenderer,
    atlas?: string,
  ) {
    const route = Array.from({ length: Math.ceil(length / 15) }, (_, i) => frame(i * 15).center)
    const t = (this.tiles = new TilesRenderer(url))
    t.setCamera(camera)
    scene.add(t.group)
    const exterior = atlas ? facadeMaterial(new T.TextureLoader().load(atlas)) : undefined
    t.addEventListener('load-model', ({ scene: model }) => {
      const glazing = new WindowBatch()
      const panes: T.Matrix4[] = [],
        ledges: T.Matrix4[] = [],
        colors: T.Color[] = [],
        trimColors: T.Color[] = []
      model.traverse((obj) => {
        if (!(obj instanceof T.Mesh)) return
        obj.receiveShadow = true
        obj.castShadow = obj.material.name !== 'ground'
        if (obj.material.name === 'ground' && obj.material.map)
          obj.material.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
        if (obj.material.name === 'roof') dressRoof(obj)
        if (obj.material.name === 'wall')
          dressWalls(obj, route, panes, ledges, colors, trimColors, undefined, glazing, exterior)
      })
      glazing.flush(model)
      for (const list of [panes, ledges]) {
        if (!list.length) continue
        const glazing = list === panes
        const material = new T.MeshStandardMaterial(
          glazing ? { metalness: 0.38, roughness: 0.23, envMapIntensity: 1.3 } : { roughness: 0.74 },
        )
        const mesh = new T.InstancedMesh(new T.BoxGeometry(), material, list.length)
        list.forEach((mat, i) => {
          mesh.setMatrixAt(i, mat)
          mesh.setColorAt(i, glazing ? colors[i] : trimColors[i])
        })
        mesh.receiveShadow = true
        model.add(mesh)
      }
    })
  }
  update() {
    this.tiles.setResolutionFromRenderer(this.camera, this.renderer)
    this.tiles.update()
  }
}
