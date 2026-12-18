import * as T from 'three'
import { TilesRenderer } from '3d-tiles-renderer'
import type { Frame } from '../Route'

import { groundLayers } from '../../../route-sdk/railway/StreetMaterials'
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
    detailBase?: string,
  ) {
    const route = Array.from({ length: Math.ceil(length / 15) }, (_, i) => frame(i * 15).center)
    const t = (this.tiles = new TilesRenderer(url))
    t.setCamera(camera)
    scene.add(t.group)
    const exterior = atlas ? facadeMaterial(new T.TextureLoader().load(atlas)) : undefined
    const layers = detailBase ? groundLayers((file) => {
      const tex = new T.TextureLoader().load(new URL(file, detailBase).href)
      tex.wrapS = tex.wrapT = T.RepeatWrapping
      return tex
    }) : undefined
    // TilesRenderer caches the source GLB materials before load-model.
    const replacements = new WeakMap<T.Object3D, T.Material[]>()
    t.addEventListener('dispose-model', ({ scene: model }) => {
      replacements.get(model)?.forEach((mat) => mat.dispose())
      replacements.delete(model)
    })
    t.addEventListener('load-model', ({ scene: model, url }) => {
      const key = /([0-9]+-[0-9]+)\.glb(?:$|\?)/.exec(url)?.[1]
      const locals: T.Material[] = []
      replacements.set(model, locals)
      const glazing = new WindowBatch()
      const panes: T.Matrix4[] = [],
        ledges: T.Matrix4[] = [],
        colors: T.Color[] = [],
        trimColors: T.Color[] = []
      model.traverse((obj) => {
        if (!(obj instanceof T.Mesh)) return
        obj.receiveShadow = true
        obj.castShadow = obj.material.name !== 'ground'
        if (obj.material.name === 'ground' && obj.material.map) {
          obj.material.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
          if (layers && key) {
            const geo = obj.geometry
            const p = geo.attributes.position
            const uv = new T.BufferAttribute(new Float32Array(p.count * 2), 2)
            for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 5, -p.getZ(i) / 5)
            geo.setAttribute('uv1', uv)
            if (!geo.attributes.normal) geo.computeVertexNormals()
            const mat = layers(obj.material.map, key)
            mat.name = 'ground'
            mat.color.copy(obj.material.color)
            locals.push(mat)
            obj.material = mat
          }
        }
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
