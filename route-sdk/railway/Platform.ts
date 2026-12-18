import * as T from 'three'

// Tileable albedo and relief in metre-space, shared by all instanced station boxes.
export function platformMaterials() {
  return (['slab', 'tactile', 'retaining'] as const).map((kind) => {
    const dots = kind === 'tactile',
      wall = kind === 'retaining'
    const n = 256,
      period = dots ? 0.6 : 2.4
    const rgb = new Uint8Array(n * n * 4)
    const relief = new Uint8Array(n * n)
    let seed = 1581
    const noise = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296 - 0.5
    const panels = Array.from({ length: 32 }, noise)
    const streak = Array.from({ length: n }, noise)
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const i = y * n + x
        const u = x / (dots || wall ? 128 : 64)
        const v = y / (dots ? 128 : wall ? 64 : 32)
        const edge = Math.min(u % 1, 1 - (u % 1), v % 1, 1 - (v % 1))
        const joint = Math.max(0, 1 - edge * (dots ? 55 : 30))
        const radius = Math.hypot(((u * 5) % 1) - 0.5, ((v * 5) % 1) - 0.5)
        const bump = dots ? T.MathUtils.smoothstep(0.24 - radius, 0, 0.1) : 0
        const pit = wall && Math.hypot(((u * 2) % 1) - 0.5, (v % 1) - 0.5) < 0.04 ? 1 : 0
        const grain = noise()
        const tone =
          218 +
          panels[Math.floor(v) * 4 + Math.floor(u)] * 24 +
          grain * (dots ? 16 : 48) -
          joint * 79 +
          bump * 24 -
          pit * 85 +
          (wall ? streak[x] * 19 + Math.sin(u * Math.PI * 4) * 6 : 0)
        rgb.set(
          [tone, tone, tone - 3, 255].map((c) => Math.min(255, c)),
          i * 4,
        )
        relief[i] = 92 + grain * (dots ? 6 : 32) + 145 * bump - joint * 60 - pit * 45
      }
    }
    const map = new T.DataTexture(rgb, n, n)
    map.colorSpace = T.SRGBColorSpace
    const bumpMap = new T.DataTexture(relief, n, n, T.RedFormat)
    for (const tex of [map, bumpMap]) {
      tex.wrapS = tex.wrapT = T.RepeatWrapping
      tex.generateMipmaps = true
      tex.minFilter = T.LinearMipmapLinearFilter
      tex.magFilter = T.LinearFilter
      tex.anisotropy = 4
      tex.needsUpdate = true
    }
    const mat = new T.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: dots ? 0.009 : 0.006,
      roughness: dots ? 0.62 : 0.89,
    })
    mat.name = 'Platform ' + kind
    mat.customProgramCacheKey = () => 'platform-' + period
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
        vec3 span=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec2 metres=abs(normal.y)>.5?span.xz:abs(normal.x)>.5?span.zy:span.xy;
        vMapUv=vBumpMapUv=(uv-.5)*metres/${period}+.5;`,
      )
    }
    return mat
  })
}
