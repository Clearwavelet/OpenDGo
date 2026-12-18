import * as T from 'three'

// Tileable aggregate with correlated albedo, height derivatives and roughness.
export function pavement() {
  const n = 512,
    len = n * n
  let state = 7061
  const random = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
  const grid = Float32Array.from({ length: len }, () => random() - 0.5)
  function noise(x: number, y: number, k: number) {
    const a = Math.floor(x / k),
      b = Math.floor(y / k),
      t = x / k - a,
      u = y / k - b
    const v = (i: number, j: number) => grid[((a + i) % (n / k)) + n * ((b + j) % (n / k))]
    return (v(0, 0) * (1 - t) + v(1, 0) * t) * (1 - u) + (v(0, 1) * (1 - t) + v(1, 1) * t) * u
  }
  const height = Float32Array.from(grid, (g, i) => g * 0.72 + noise(i % n, i >> 9, 4) * 0.4)
  const color = new Uint8Array(len * 4),
    normal = new Uint8Array(len * 4),
    rough = new Uint8Array(len * 4)
  for (let i = 0; i < len; i++) {
    const x = i % n,
      y = i >> 9
    const dx = height[i] - height[y * n + ((x + 1) % n)],
      dy = height[i] - height[(i + n) % len]
    const tone = Math.max(
      0,
      Math.min(255, 202 + height[i] * 81 + noise(x, y, 32) * 35 + noise(x, y, 128) * 28),
    )
    color.set([tone, tone, tone, 255], 4 * i)
    normal.set([128 + dx * 76, 128 + dy * 76, 248, 255], 4 * i)
    rough.set([0, 211 + height[i] * 54, 0, 255], 4 * i)
  }
  function texture(data: Uint8Array) {
    const t = new T.DataTexture(data, n, n)
    t.generateMipmaps = true
    t.anisotropy = 8
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.minFilter = T.LinearMipmapLinearFilter
    t.magFilter = T.LinearFilter
    t.needsUpdate = true
    return t
  }
  const map = texture(color)
  map.colorSpace = T.SRGBColorSpace
  const pavementMat = new T.MeshStandardMaterial({
    map,
    normalMap: texture(normal),
    normalScale: new T.Vector2(0.56, 0.56),
    roughnessMap: texture(rough),
    vertexColors: true,
    side: T.DoubleSide,
  })
  pavementMat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
      float relief=1.-smoothstep(18.,85.,length(vViewPosition));
      vec3 grit=texture2D(map,vMapUv*2.6).rgb;
      diffuseColor.rgb*=1.16+relief*(grit-.6)*.66;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
      normal=normalize(mix(tbn[2],normal,relief));`,
      )
  }
  return pavementMat
}
type Offset = (m: number, x: number, h: number) => T.Vector3
export function ribbon(
  group: T.Group,
  at: Offset,
  a: number,
  b: number,
  material: T.Material,
  ground = false,
) {
  const xyz: number[] = [],
    uv: number[] = [],
    rgb: number[] = [],
    idx: number[] = []
  const cuts = ground
    ? [-52, -6, 6, 52]
    : [
        -5.32, -4.8, -4, -3.3, -2.4, -1.42, -1.41, -1.3, -0.72, -0.64, -0.5, -0.38, 0.38, 0.5, 0.64, 0.72,
        1.3, 1.41, 1.42, 2.4, 3.3, 4, 4.8, 5.32,
      ]
  const steps = Math.ceil(b - a)
  for (let j = 0; j <= steps; j++) {
    const m = a + ((b - a) * j) / steps
    cuts.forEach((x, k) => {
      const d = Math.abs(x),
        rail = d <= 1.41
      const h = ground ? -0.51 : rail ? -0.024 : -0.034
      xyz.push(...at(m, x, h).toArray())
      uv.push(...(ground ? [0.5 + x / 104, 1 - j / steps] : [x / 4, m / 4]))
      const tint = new T.Color(
        rail ? (d >= 0.5 && d <= 0.72 ? 0x84745f : 0xc3ab81) : d === 2.4 || d === 4 ? 0x767778 : 0x89898b,
      )
      rgb.push(...tint.toArray())
      if (k && j) {
        const i = j * cuts.length + k,
          l = i - cuts.length
        idx.push(l - 1, i, i - 1, l - 1, l, i)
      }
    })
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const mesh = new T.Mesh(geo, material)
  mesh.receiveShadow = true
  group.add(mesh)
}

// UV0 follows the rectified aerial strip. UV1 repeats fine aggregate in metres.
export function terrain(
  group: T.Group,
  at: Offset,
  a: number,
  b: number,
  map: T.Texture,
  detail: T.MeshStandardMaterial | ReturnType<typeof groundLayers>,
  has: (key: string, m: number) => boolean | undefined,
) {
  const position: number[] = [],
    uv: number[] = [],
    grain: number[] = [],
    index: number[] = []
  const steps = Math.ceil((b - a) / 1.5)
  for (let j = 0; j < steps; j++) {
    const lo = a + ((b - a) * j) / steps,
      hi = a + ((b - a) * (j + 1)) / steps,
      mid = (lo + hi) / 2
    if (has('bridge', mid)) continue
    const left = has('coast', mid) ? -15 : -52
    const y = has('elevated', mid) ? -6.82 : -0.55
    const cuts = [left, -6, 6, 22, 52]
    const first = position.length / 3
    for (const m of [lo, hi])
      for (const x of cuts) {
        position.push(...at(m, x, y).toArray())
        uv.push(0.5 + x / 104, 1 - (m - a) / (b - a))
        grain.push(x / 5, m / 5)
      }
    for (let k = 1; k < cuts.length; k++) {
      const i = first + k,
        l = i + cuts.length
      index.push(i - 1, l, l - 1, i - 1, i, l)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('uv1', new T.Float32BufferAttribute(grain, 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  const material =
    typeof detail === 'function'
      ? detail(map, a)
      : new T.MeshStandardMaterial({
          map,
          normalMap: detail.normalMap,
          roughnessMap: detail.roughnessMap,
          normalScale: new T.Vector2(0.48, 0.48),
          side: T.DoubleSide,
        })
  const mesh = new T.Mesh(geo, material)
  mesh.receiveShadow = true
  group.add(mesh)
}

// Linear data, never sRGB. Each shared detail texture packs normal XY and grain.
export function groundLayers(load: (file: string) => T.Texture) {
  const layer = (name: string) => {
    const tex = load(name + '.png')
    tex.colorSpace = T.NoColorSpace
    tex.channel = 1
    tex.anisotropy = 2
    return tex
  }
  const chips = layer('chips'),
    grass = layer('sward'),
    road = layer('asphalt')
  return (map: T.Texture, start: number | string) => {
    const weights = layer('mix-' + start)
    weights.flipY = map.flipY
    weights.wrapS = weights.wrapT = T.ClampToEdgeWrapping
    const mat = new T.MeshStandardMaterial({ map, normalMap: chips, side: T.DoubleSide, roughness: 0.9 })
    mat.addEventListener('dispose', () => weights.dispose())
    mat.onBeforeCompile = (s) => {
      s.uniforms.coverWeights = { value: weights }
      s.uniforms.grassTile = { value: grass }
      s.uniforms.roadTile = { value: road }
      s.fragmentShader =
        'uniform sampler2D coverWeights,grassTile,roadTile;\n' +
        s.fragmentShader
          .replace(
            '#include <map_fragment>',
            `#include <map_fragment>
          float rangeM=length(vViewPosition);
          float nearMix=1.-smoothstep(16.,80.,rangeM);
          vec2 slope=vec2(0.);
          float surfaceRough=.9;
          vec2 uvM=vNormalMapUv*5.;
          vec2 dx=dFdx(uvM),dy=dFdy(uvM);
          vec2 mx=dFdx(vMapUv),my=dFdy(vMapUv);
          if(nearMix>0.){
            vec3 w=textureGrad(coverWeights,vMapUv,mx,my).rgb;
            float neutral=max(0.,1.-dot(w,vec3(1.)));
            vec3 turf=textureGrad(grassTile,uvM/2.,dx/2.,dy/2.).rgb;
            vec3 rock=textureGrad(normalMap,uvM/2.5,dx/2.5,dy/2.5).rgb;
            vec3 tar=textureGrad(roadTile,uvM/2.,dx/2.,dy/2.).rgb;
            vec3 grain=vec3(turf.b,rock.b,tar.b)-.5;
            float micro=dot(grain,w*vec3(1.5,1.6,1.1))+neutral*grain.b*.58;
            diffuseColor.rgb*=max(.32,1.+micro*nearMix);
            slope=((turf.rg-.5)*w.r+(rock.rg-.5)*w.g+(tar.rg-.5)*(.65*w.b+.28*neutral))*nearMix*1.7;
            surfaceRough=mix(.9,clamp(dot(w,vec3(.96,.86,.76))+neutral*.9-.23*micro,.55,1.),nearMix);
          }`,
          )
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=surfaceRough;')
          .replace('#include <normal_fragment_maps>', 'normal=normalize(tbn*vec3(slope,1.));')
    }
    return mat
  }
}

// Packed chip texture is independent of the tint of the local stone photograph.
export function trackBed(load: (file: string) => T.Texture) {
  const chips = load('chips.png')
  chips.colorSpace = T.NoColorSpace
  chips.repeat.set(1.65, 0.72)
  const mat = new T.MeshStandardMaterial({ map: load('rocky_gravel.jpg'), normalMap: chips })
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      float lum=dot(diffuseColor.rgb,vec3(.299,.587,.114));
      diffuseColor.rgb=mix(vec3(lum)*vec3(1.12,1.,.92),diffuseColor.rgb,.14)*1.92;`,
    )
  }
  addStoneDetail(mat, chips)
  return mat
}

// Preserve route-specific oil stains and sleeper shadows when layering chip detail.
export function addStoneDetail(mat: T.MeshStandardMaterial, chips: T.Texture) {
  mat.bumpMap = null
  mat.normalMap = chips
  const tint = mat.onBeforeCompile
  const key = mat.customProgramCacheKey()
  mat.customProgramCacheKey = () => 'chips-' + key
  mat.onBeforeCompile = (s, renderer) => {
    tint.call(mat, s, renderer)
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      float fine=1.-smoothstep(14.,70.,length(vViewPosition));
      vec3 chip=texture2D(normalMap,vNormalMapUv).rgb;
      diffuseColor.rgb*=max(.3,1.+fine*(chip.b-.5)*1.95);`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=.89+(.5-chip.b)*.18*fine;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize(tbn*vec3((chip.rg-.5)*2.2*fine,1.));')
  }
}
