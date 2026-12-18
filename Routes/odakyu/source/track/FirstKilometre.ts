import { asset } from '../assets'
import * as T from 'three'
import type { frame as trackFrame } from './TrackBuilder'

type Kit = {
  signal: (x: number, y: number, z: number, aspect: string, face?: number) => void
  set: (m: number) => void
  box: (
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    kind?: string,
  ) => void
  bar: (color: number, a: number[], b: number[], size: number) => void
  scene: T.Group
  frame: typeof trackFrame
}

function paint(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  draw(el.getContext('2d')!)
  const texture = new T.CanvasTexture(el)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

// Tiled surfaces use physical box dimensions so joint spacing survives instancing.
export function surfaceMaterials() {
  const materials: Record<string, T.Material> = {}
  let seed = 902
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (const style of ['brick', 'paving', 'concrete', 'rib', 'panel', 'glazing', 'tactile']) {
    const map = paint(512, 512, (c) => {
      c.fillStyle = '#efede8'
      c.fillRect(0, 0, 512, 512)
      const brick = style === 'brick'
      const rows = brick ? 32 : style === 'paving' ? 6 : style === 'panel' ? 2 : 1
      const cols = brick ? 10 : style === 'paving' ? 6 : style === 'rib' ? 32 : 2
      for (let y = 0; y < rows; y++)
        for (let x = -1; x < cols; x++) {
          const u = ((x + (brick ? (y % 2) * 0.5 : 0)) * 512) / cols,
            v = (y * 512) / rows
          c.fillStyle = 'rgba(34,30,25,.42)'
          c.fillRect(u, v, 512 / cols, 512 / rows)
          c.fillStyle = 'hsl(35,7%,' + (84 + rand() * 15) + '%)'
          c.fillRect(u + 1, v + 1, 512 / cols - 2, 512 / rows - 2)
        }
      if (style === 'tactile') {
        c.fillStyle = '#eaa51d'
        c.fillRect(0, 0, 512, 512)
        for (let x = 8; x < 512; x += 16)
          for (let y = 8; y < 512; y += 16) {
            c.fillStyle = '#9f6e20'
            c.beginPath()
            c.arc(x, y, 5, 0, Math.PI * 2)
            c.fill()
            c.fillStyle = '#ffce48'
            c.beginPath()
            c.arc(x - 1, y - 1, 4, 0, Math.PI * 2)
            c.fill()
          }
      }
      if (style === 'glazing') {
        const g = c.createLinearGradient(0, 0, 0, 512)
        g.addColorStop(0, '#627789')
        g.addColorStop(0.42, '#cdeaff')
        g.addColorStop(0.62, '#bbd1db')
        g.addColorStop(1, '#587387')
        c.fillStyle = g
        c.fillRect(0, 0, 512, 512)
        for (let i = 0; i < 17; i++) {
          c.fillStyle = 'rgba(40,54,58,.26)'
          c.fillRect(32 * i, 265 + rand() * 106, 31, 250)
        }
        for (let i = 0; i < 8; i++) {
          c.fillStyle = '#ffffff38'
          c.fillRect(i * 64, 0, 3, 512)
        }
      }
      for (let i = 0; i < 240; i++) {
        c.fillStyle = 'rgba(50,40,34,' + rand() * 0.065 + ')'
        c.fillRect(rand() * 512, rand() * 512, rand() * 10, rand() * 125)
      }
      const im = c.getImageData(0, 0, 512, 512)
      for (let i = 0; i < im.data.length; i += 4) {
        const v = (rand() - 0.5) * (style === 'concrete' ? 74 : 22)
        for (let j = 0; j < 3; j++) im.data[i + j] += v
      }
      c.putImageData(im, 0, 0)
    })
    map.wrapS = map.wrapT = T.RepeatWrapping
    const mat = new T.MeshStandardMaterial({
      map,
      roughness: style === 'glazing' ? 0.17 : style === 'rib' ? 0.47 : 0.83,
      metalness: style === 'glazing' ? 0.45 : style === 'rib' ? 0.42 : 0.03,
    })
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
  vec3 ext=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
  vec2 metres=abs(normal.y)>.5?ext.xz:abs(normal.x)>.5?ext.zy:ext.xy;
  vMapUv=uv*metres/2.0;`,
      )
    }
    materials[style] = mat
  }
  const stone = new T.TextureLoader().load(asset('concrete_wall_004.jpg'))
  stone.colorSpace = T.SRGBColorSpace
  stone.wrapS = stone.wrapT = T.RepeatWrapping
  stone.anisotropy = 4
  materials.stone = new T.MeshLambertMaterial({ map: stone, color: new T.Color().setScalar(1.65) })
  materials.stone.onBeforeCompile = materials.concrete.onBeforeCompile
  return materials
}

export function firstKilometre({ signal, set, box, bar, scene, frame }: Kit) {
  const ivory = 0xf3e4cd,
    steel = 0x545956,
    metal = 0x666869,
    dark = 0x303235,
    warm = 0xffedc8,
    silver = 0xbdbdb9
  const signs = new Map<string, T.MeshBasicMaterial>()
  function placard(m: number, x: number, y: number, text: string, w: number, h: number, side = 0) {
    if (!signs.has(text)) {
      const map = paint(1024, 256, (c) => {
        const mural = text === 'history',
          name = text.startsWith('OH')
        c.fillStyle = mural ? '#f2e8d8' : name ? '#fafaf6' : '#262824'
        c.fillRect(0, 0, 1024, 256)
        if (mural) {
          c.fillStyle = '#ac3732'
          c.fillRect(0, 189, 1024, 67)
          for (let i = 0; i < 3; i++) {
            c.save()
            c.translate(344 * i, 0)
            c.fillStyle = ['#ae342b', '#c8c2ae', '#ce4531'][i]
            c.beginPath()
            c.moveTo(6, 173)
            c.lineTo(6, 91)
            c.lineTo(274, 91)
            c.lineTo(328, 154)
            c.lineTo(328, 173)
            c.fill()
            c.fillStyle = '#47464b'
            for (let j = 0; j < 9; j++) c.fillRect(10 + j * 30, 103, 26, 28)
            c.fillStyle = '#fff5df'
            c.fillRect(6, 142, 304, 7)
            c.font = 'bold 26px sans-serif'
            c.fillText(['1957   SE', '1980   LSE', '2005   VSE'][i], 45, 231)
            c.restore()
          }
          c.fillStyle = '#854941'
          c.font = '36px sans-serif'
          c.fillText('ODAKYU     ROMANCECAR', 220, 57)
        } else {
          const [title, sub] = text.split('|')
          c.fillStyle = name ? '#0067ae' : '#d05d35'
          c.fillRect(0, 157, 1024, 99)
          c.fillStyle = name ? '#152e46' : 'white'
          c.font = 'bold 106px sans-serif'
          c.textAlign = 'center'
          c.fillText(title, 512, 121, 974)
          c.fillStyle = '#fff'
          c.font = 'bold 59px sans-serif'
          c.fillText(sub, 512, 230, 960)
        }
      })
      signs.set(text, new T.MeshBasicMaterial({ map }))
    }
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), signs.get(text))
    const f = frame(m)
    mesh.position.copy(f.at(x, y))
    mesh.lookAt(mesh.position.clone().addScaledVector(side ? f.right : f.forward, side || -1))
    scene.add(mesh)
    if (!side) {
      const back = mesh.clone()
      back.rotateY(Math.PI)
      scene.add(back)
    }
  }
  function platform(m: number, edge: number, s: number, width: number, main: boolean) {
    const x = edge + (s * width) / 2
    box(0x373639, x, 0.76, 0, width - 0.45, 1.5, 2.08, 'retaining')
    box(main ? 0xe9d9bd : 0x91908c, x, 1.93, 0, width, 0.25, 2.1, 'paving')
    box(0x85817b, edge + s * 0.24, 1.62, 0, 0.24, 0.46, 0.22)
    box(0x564f48, edge + s * 0.17, 1.77, 0, 0.22, 0.14, 2.08)
    box(0xd2a439, edge + s * 0.12, 1.54, 0, 0.038, 0.037, 2.05)
    for (let i = 0; i < 5; i++)
      box(0xd5d1c7, edge + s * (0.045 + i * 0.053), 2.07, 0, 0.038, 0.035, 2.05)
    if (!main || s === 1) {
      box(0xf7ba32, edge + s * 0.65, 2.073, 0, 0.36, 0.032, 2.06, 'tactile')
      if (main) box(0xbd5538, edge + s * 0.32, 2.07, 0, 0.088, 0.03, 2.06)
    }
  }
  // The cab origin is several metres short of the platform buffer.
  set(0)
  box(0xaf3228, 1.8, 4.25, -10, 19, 6, 0.38, 'panel')
  box(0xad352c, 9.38, 4.22, -5, 0.39, 5.1, 10.3, 'panel')
  box(0xe4ccad, 7.21, 1.9, -2.3, 4.3, 0.34, 4.7, 'paving')
  box(0x8f211e, -5.04, 4.18, -5, 0.38, 5.1, 10.15, 'panel')
  box(0xe3c49c, 2, 6.61, -5, 15, 0.36, 10.08, 'panel')
  box(0xcab699, 2, 1.89, -7.05, 16, 0.34, 5.86, 'paving')
  box(0x4c4940, 0, 0.55, -2.3, 3.5, 0.25, 4.9, 'concrete')
  for (const s of [-1, 1]) {
    box(0xded1b9, s * 3.52, 1.9, -2.18, 3.8, 0.32, 4.47, 'paving')
    box(metal, s * 0.5685, 0.91, -1.95, 0.07, 0.12, 4)
    bar(0xde702d, [s * 0.59, 0.93, -2.4], [s * 0.59, 1.66, -3.5], 0.17)
    box(dark, s * 0.59, 1.66, -3.6, 0.44, 0.36, 0.58)
    box(warm, s * 3.25, 6.37, -5, 0.15, 0.08, 9.9, 'lamp')
    for (let i = 0; i < 4; i++) {
      box(s === 1 ? 0xb3cbd1 : metal, s * 1.72, 2.57, -i - 1, 0.095, 1, 0.95)
      box(metal, s * 1.72, 2.63, -i - 0.5, 0.11, 1.2, 0.08)
    }
  }
  box(dark, 0, 1.78, -3.64, 2.86, 0.28, 0.45)
  for (const s of [-1, 1])
    bar(0xffffff, [-0.19, 2.18 + s * 0.19, -3.54], [0.19, 2.18 - s * 0.19, -3.54], 0.048)
  for (let j = 0; j < 5; j++) {
    box(0x38322e, j - 2, 3.31, -9.74, 0.92, 2.56, 0.24, 'glazing')
    box(silver, j - 2, 2.83, -5, 0.08, 1.53, 0.09)
  }
  box(silver, 0, 3.4, -5, 4.15, 0.095, 0.12)
  // Low ceiling return, illuminated ticket gates and display counters behind the buffer.
  for (const x of [-3.6, 3.6]) {
    box(0xe4d1ac, x, 4.23, -7.82, 0.77, 4.76, 0.88, 'panel')
    box(warm, x, 5.53, -7.82, 0.82, 0.31, 0.91, 'lamp')
    for (let i = 0; i < 3; i++) {
      const z = -1.45 - i * 1.8
      box(silver, x, 2.79, z, 1.19, 0.1, 1.63)
      for (const j of [-1, 1]) box(metal, x + j * 0.47, 2.42, z, 0.07, 0.8, 0.08)
      for (let j = 0; j < 4; j++)
        box([0xd7d1b2, 0xae5d46, 0x4c7585, 0xbbb0a2][j], x, 2.96, z - 0.58 + j * 0.38, 0.86, 0.25, 0.32)
    }
  }
  box(0x6e3221, 0, 5.72, -8.44, 7, 0.75, 0.88)
  box(warm, 0, 5.32, -8.26, 7, 0.069, 0.27, 'lamp')
  for (let i = -4; i <= 4; i++) {
    box(0xd7d4b7, i * 0.64, 3.33, -9.55, 0.59, 2.29, 0.08, 'glazing')
    box(0xa79c83, i * 0.64, 2.55, -7.54, 0.3, 1.05, 0.94)
    box(0x5e9aa5, i * 0.64, 3.08, -7.54, 0.29, 0.1, 0.91, 'lamp')
  }
  for (const x of [-1, 1])
    for (const z of [-1, -3, -5, -7]) box(warm, x * 2.25, 6.34, z, 0.17, 0.1, 0.17, 'lamp')
  // Small services and laminated poster cases on the boarding concourse.
  for (let m = 12; m < 168; m += 16) {
    set(m)
    for (const x of [4.11, 5.06]) {
      box(0xcbb99d, x, 4.05, -0.7, 0.15, 3.82, 0.17)
      box(0x514945, x, 2.24, -0.7, 0.17, 0.29, 0.19)
    }
    box(0x4a4946, 4.56, 4.23, -0.68, 0.83, 1.35, 0.12)
    box(0xf0e5cd, 4.56, 4.23, -0.76, 0.76, 1.26, 0.04)
    box(0x307397, 4.56, 4.4, -0.8, 0.63, 0.48, 0.024, 'glazing')
    for (let i = 0; i < 5; i++) box(0x59606a, 4.56, 4.06 - i * 0.072, -0.8, 0.56 - i * 0.04, 0.03, 0.022)
    box(0xffc856, 3.91, 4.44, -0.69, 0.23, 0.39, 0.15)
    box(0xb53828, 3.91, 4.44, -0.78, 0.13, 0.13, 0.04)
  }
  // 01:42:14–01:42:57. One track, narrow glazing side and wide boarding side.
  for (let m = 0; m < 172; m += 2) {
    set(m)
    platform(m, -1.63, -1, 3.5, true)
    platform(m, 1.63, 1, 8.1, true)
    box(0xe3d4bd, 2.25, 6.93, 0, 15, 0.35, 2.16, 'panel')
    for (const s of [-1, 1]) {
      box(0xd8c9b2, 2.98 * s, 6.49, 0, 3.2, 0.61, 2.11)
      box(warm, 2.14 * s, 6.16, 0, 0.15, 0.048, 2.02, 'lamp')
      box(0x696361, 0.73 * s, 6.62, 0, 0.085, 0.09, 2.03)
      box(0x776956, s * 1.44, 1.06, 0, 0.18, 0.15, 2.03)
      if (m % 4 === 0) box(metal, 0, 6.54, 0, 2.86, 0.09, 0.08)
    }
    if (m % 6 === 0) {
      for (const x of [-0.92, 0.92]) {
        box(0x464444, x, 6.4, 0, 0.043, 0.56, 0.043)
        box(0x3a3432, x * 0.5, 6.12, 0, 0.96, 0.037, 0.036)
      }
    }
    if (m % 12 === 0) {
      box(0x252326, 0, 0.836, 0, 1.03, 0.034, 0.83)
      box(0xe6b331, 0, 0.858, 0, 0.56, 0.025, 0.32)
      for (const s of [-1, 1]) box(0x5f5548, s * 0.95, 1.25, 0, 0.064, 0.09, 2)
    }
    if (m >= 40 && m < 78) {
      box(0x334049, 7, 3.42, 0, 0.16, 2.72, 2.15, 'glazing')
      box(0x8e624c, 6.91, 4.96, 0, 0.3, 0.46, 2.13, 'panel')
      box(metal, 6.86, 3.36, 0, 0.085, 2.67, 0.072)
      box(0xffe5ab, 6.76, 4.67, 0, 0.08, 0.06, 2.13, 'lamp')
      if (m % 6 === 0) placard(m, 6.83, 3.77, 'OH 01    新宿|Shinjuku', 2, 0.63, -1)
    }
    if (m < 82) {
      box(0xc9eaff, -5.12, 4.36, 0, 0.23, 4.68, 2.15, 'glazing')
      box(0xb49b80, -4.92, 2.54, 0, 0.37, 0.97, 2.11, 'brick')
      box(0x575254, -4.94, 4.57, 0, 0.13, 0.08, 2.09)
      box(0x474e51, -4.91, 4.53, 0, 0.13, 3.1, 0.073)
      box(warm, -3.75, 6.15, 0, 0.18, 0.045, 0.19, 'lamp')
      if (m % 6 === 2) {
        for (const j of [-1, 1]) bar(0x876c57, [-4.74, 2.7, j * 2.94], [-4.74, 6.37, -j * 2.94], 0.51)
        box(0x997f64, -4.76, 4.51, 3, 0.41, 3.92, 0.37, 'brick')
      }
    } else {
      box(m > 135 ? 0xdcd7c8 : 0xdebf99, -4.75, 4.2, 0, 0.3, 4.3, 2.13, 'brick')
      if (m % 8 === 0 && m < 136) box(ivory, -4.18, 4.1, 0, 1.05, 4.3, 1.05, 'panel')
    }
    box(m < 18 ? 0xb73325 : 0xe1c9a9, 9.49, 4, 0, 0.28, 5.6, 2.18, 'panel')
    box(warm, 6.83, 6.62, 0, 1.27, 0.05, 0.35, 'lamp')
    if (m % 8 === 0) {
      box(ivory, 4.58, 4.22, 0, 0.94, 4.38, 1.12, 'panel')
      box(metal, 4.58, 2.28, 0, 1, 0.42, 1.17)
      box(0xb35447, 4.58, 5.63, 0, 0.97, 0.24, 1.16)
      box(0xffe6ab, 4.58, 5.98, 0, 1, 0.42, 1.17, 'lamp')
    }
    if (m % 32 === 6) {
      placard(m, 3.85, 4.88, '2  特急ロマンスカー|Limited Express   →', 2.62, 0.61)
      for (const x of [3, 4.65]) box(dark, x, 5.7, 0, 0.03, 1.04, 0.03)
      placard(m + 4, 7.12, 4.97, '出口    ↑    西口|Exit   /   West Gate', 2.95, 0.63)
    }
  }
  for (const m of [141, 151, 161]) placard(m, -4.49, 3.55, 'history', 9.98, 2.85, 1)
  for (const m of [28, 80, 120, 157]) {
    set(m)
    for (let i = 0; i < 4; i++) {
      const z = i * 0.62
      box(0x637d87, 6.12, 2.62, z, 0.53, 0.13, 0.59)
      box(0x415865, 6.39, 2.93, z, 0.11, 0.62, 0.59)
      box(metal, 6.11, 2.31, z, 0.14, 0.55, 0.11)
    }
    box(0xd7d5c8, 7.3, 3.26, -1.2, 1.15, 2.39, 1.85, 'panel')
    box(0x31424b, 6.7, 3.54, -1.2, 0.08, 1.04, 1.62)
    for (let j = 0; j < 8; j++)
      for (let k = 0; k < 3; k++)
        box(
          [0xd95936, 0x77a69e, 0xf6d473][(k + j) % 3],
          6.64,
          3.2 + k * 0.33,
          -1.88 + j * 0.19,
          0.08,
          0.22,
          0.124,
        )
  }
  // 01:41:37–01:42:14. Painted girders, circular piers and the pointwork gallery.
  for (let m = 173; m < 555; m += 3) {
    set(m)
    box(0x66615c, 0, 8.75, 0, 25, 0.36, 3.27, 'concrete')
    box(0x56514c, 0, 8.1, 0, 25, 1, 0.16)
    box(0x68605b, 0, 7.62, 0, 25, 0.11, 0.45)
    for (const s of [-1, 1]) {
      const x = s < 0 ? -6.44 : 6.36
      for (const u of [0.57, 2.9, 5.6]) {
        box(0x4b4540, s * u, 8.19, 0, 0.22, 0.67, 3.12)
        box(0x78716c, s * u, 7.85, 0, 0.39, 0.05, 3.12)
      }
      if (m % 9 === 2) {
        box(0xbab2a5, x, 3.88, 0, 0.96, 8.1, 0.96, 'post')
        box(0x585655, x, 0.61, 0, 1.25, 1.35, 1.25)
        box(0x77736e, x, 7.32, 0, 1.37, 0.54, 1.37)
        for (const h of [5.28, 6.93]) box(0x606060, x, h, 0, 1.04, 0.094, 1.04, 'post')
        box(0xf7f1da, s * 3.15, 7.48, 0, 0.42, 0.14, 0.64, 'lamp')
        box(steel, s * 2.1, 7.37, 0, 5, 0.08, 0.12)
        bar(steel, [s * 1.2, 7.35, 0], [0, 6.1, 0], 0.054)
      }
      if (s === 1 || m < 246) box(0xada9a0, s * 10.25, 3.74, 0, 0.25, 8, 3.22, 'panel')
      for (const h of [2.44, 4.35, 5.26]) box(0x655e56, s * 5.79, h, 0, 0.09, 0.11, 3.15)
      box(0x978f84, s * 5.78, 1.07, 0, 0.61, 0.33, 3.12, 'concrete')
      if (m % 15 === 8) {
        box(0x9a9e99, s * 5.66, 1.84, 0, 0.5, 1.35, 0.87, 'panel')
        box(dark, s * 5.37, 1.96, 0, 0.11, 0.27, 0.08)
      }
      for (const h of [1.3, 1.75, 2.12]) box(0x9e9e99, s * 5.43, h, 0, 0.046, 0.046, 3.09)
      box(0x8b8984, s * 5.43, 1.62, 0, 0.073, 1.32, 0.073)
    }
    if (m > 352 && m < 418) {
      box(0x484847, 2.07, 0.89, 0, 0.35, 0.32, 3.15)
      for (const x of [1.9, 2.08, 2.24]) box(0x242227, x, 1.08, 0, 0.09, 0.07, 3.15)
      if (m % 12 === 5) box(0xd4aa44, 2.09, 1.19, 0, 0.68, 0.27, 0.77)
    }
  }
  for (const m of [185, 354, 536]) {
    set(m)
    box(0x565456, 0, 7.01, 0, 12, 0.42, 0.3)
    for (const x of [-2, 2]) {
      box(metal, x, 6.54, 0, 0.12, 0.82, 0.12, 'post')
      for (const facing of [-1, 1])
        signal(x, 5.62, 0.27 * facing, x * facing > 0 ? 'green' : 'red', facing)
    }
  }
  set(555)
  box(0xd3d0c3, 0, 8.48, 0, 26, 2.38, 1, 'panel')

  box(0xebe9df, 0, 9.74, 0.45, 26, 0.14, 0.43, 'panel')
  for (let x = -12; x <= 12; x += 2) box(0xa8a9a3, x, 8.48, 0.52, 0.036, 2.36, 0.044, 'alloy')
  // 01:41:22 and 01:41:35. Two different crossings and the pale green footbridge.
  for (const m of [578, 731, 986]) {
    set(m)
    if (m === 578) {
      // Road approaches beyond the flangeways. Keep curbs clear of the railway.
      for (const side of [-1, 1]) {
        box(0x686766, side * 33, 0.79, 0, 28, 0.25, 18, 'concrete')
        for (const z of [-7.5, 7.5]) {
          box(0x58927e, side * 33, 0.93, z, 28, 0.04, 2.92)
          box(0xd7d7c7, side * 33, 0.96, z * 0.8, 28, 0.035, 0.13)
          box(0xbabbb2, side * 27, 0.9, z * 1.41, 36, 0.34, 3.08, 'paving')
          box(0xd4d2c8, side * 27, 1.09, z * 1.215, 36, 0.17, 0.28, 'concrete')
          for (let j = 0; j < 15; j++) {
            const x = side * (9.4 + j * 2.4)
            box(steel, x, 1.55, z * 1.25, 0.075, 1.1, 0.075, 'post')
            for (const h of [1.59, 2.06])
              box(steel, x + side * 1.2, h, z * 1.25, 2.44, 0.06, 0.06, 'alloy')
          }
        }
        for (let j = 0; j < 7; j++) box(0xe1dfcc, side * (15 + 4 * j), 0.96, 0, 2, 0.022, 0.13)
        for (let j = -6; j <= 6; j++) box(0xdad8c7, side * 13, 0.96, j * 0.89, 2.4, 0.025, 0.4)
      }
    }
    const half = m === 578 ? 9 : 3.6
    box(m === 578 ? 0xa35449 : 0x67696a, 0, 0.84, 0, 38, 0.19, half * 2)
    for (const s of [-1, 1]) {
      box(0x529c85, 0, 0.944, s * (half - 1.48), 38, 0.014, 2.93)
      for (const z of [half - 0.08, half - 2.98]) box(0xe7e6d7, 0, 0.954, s * z, 38, 0.013, 0.13)
      const x = s < 0 ? (m === 578 ? -8 : -4) : 8
      for (const z of [-half - 0.45, half + 0.45]) {
        for (let i = 0; i < 16; i++)
          box(i % 2 ? 0x232526 : 0xf1bb2e, x, 1 + i * 0.26, z, 0.19, 0.27, 0.19)
        for (const i of [-1, 1]) {
          bar(0xffc82e, [x - 0.58, 4.6 + i * 0.52, z], [x + 0.58, 4.6 - i * 0.52, z], 0.13)
          if (i < 0) box(metal, x, 3.87, z, 0.91, 0.08, 0.09)
          signal(x + i * 0.25, 3.87, z - 0.1, 'cross')
          signal(x + i * 0.25, 3.87, z + 0.1, 'cross', 1)
        }
        box(0xd6ad42, x, 1.57, z, 0.62, 1.14, 0.57)
      }
      for (let i = 0; i < 22; i++)
        box(i % 2 ? dark : 0xffd442, x, 1.93, ((i - 10.5) * half) / 11, 0.11, 0.12, half / 11 + 0.002)
    }
  }
  // Inbound view at 01:41:21. The number board faces the approaching cab.
  set(738)
  box(steel, 6.88, 2, 0, 0.085, 2.85, 0.085, 'post')
  const board = paint(256, 320, (c) => {
    c.fillStyle = '#212425'
    c.fillRect(0, 0, 256, 320)
    c.fillStyle = '#f9ce51'
    c.textAlign = 'center'
    c.font = 'bold 164px sans-serif'
    c.fillText('35', 128, 160)
    c.fillRect(0, 188, 256, 7)
    c.font = 'bold 85px sans-serif'
    c.fillText('61', 128, 290)
  })
  const marker = new T.Mesh(
    new T.BoxGeometry(0.52, 0.65, 0.048),
    new T.MeshStandardMaterial({ map: board }),
  )
  marker.position.copy(frame(738).at(6.88, 3.05))
  marker.lookAt(marker.position.clone().add(frame(738).forward))
  scene.add(marker)
  set(724)
  box(steel, 6.96, 3, 0, 0.13, 5.3, 0.13, 'post')
  box(steel, 6.96, 5.19, 0, 1.18, 0.13, 0.18)
  signal(7.28, 5.24, 0.23, 'red', 1)
  signal(6.59, 5.82, 0.23, 'yellow', 1)
  set(718)
  const green = 0x90b6ae
  box(green, 1.5, 8.21, 0, 20, 0.83, 3.28, 'panel')
  for (const s of [-1, 1]) {
    box(green, 1.5, 9.2, s * 1.55, 20, 1.31, 0.12, 'rib')
    const x = 1.5 + s * 9
    box(green, x, 4.13, 0, 0.8, 8.27, 2.52)
    for (let j = 0; j < 43; j++) box(0x7e8e89, x, 8.54 - 0.18 * j, j * 0.3, 2.25, 0.19, 0.32)
    for (const a of [-1, 1]) {
      for (const h of [0, 0.97])
        bar(green, [x + a * 1.14, 8.54 + h, 0], [x + a * 1.14, 1 + h, 12.62], h ? 0.09 : 0.36)
      for (let j = 0; j < 43; j += 2)
        box(green, x + a * 1.14, 8.96 - 0.18 * j, j * 0.3, 0.06, 1.08, 0.07)
    }
  }
  for (const m of [604, 653, 702, 768, 796]) {
    set(m)
    const x = m < 626 ? -6.42 : -3.34
    box(0x747771, x, 4.19, 0, 0.32, 8.44, 0.32, 'post')
    for (const y of [4.61, 5.29, 6.12, 6.58]) {
      box(0x4c504b, x, y, 0, 1.62, 0.11, 0.11)
      for (const s of [-1, 1]) box(0xe8e7da, x + s * 0.62, y + 0.15, 0, 0.13, 0.29, 0.13, 'post')
    }
    box(0xacaea3, x + 0.1, 3.09, 0, 0.45, 0.68, 0.45, 'panel')
    for (const j of [-1, 1]) {
      box(0x424442, x + j * 0.22, 2.51, 0, 0.03, 2.9, 0.03)
      box(0xd3d7c9, 6.85, 1.47, j * 0.5, 0.65, 1.22, 0.86, 'panel')
      for (let k = 0; k < 5; k++) box(0x535350, 6.51, 1.26 + k * 0.06, j * 0.5, 0.02, 0.027, 0.44)
    }
  }
  // Parapets, utility poles, conduits, barrier and steel lattice over the yard.
  // Pale retaining plinth and wire fence beneath the arched facade at 01:41:17.
  for (let m = 745; m < 777; m += 2) {
    set(m)
    box(0xd2d4c9, 8.15, 0.95, 0, 0.42, 1.92, 2.06, 'concrete')
    box(0x478878, 8.15, 2.49, 0, 0.069, 1.22, 0.073, 'alloy')
    for (let j = 0; j < 12; j++) box(0x5b9c87, 8.12, 2.47, j / 6 - 0.96, 0.013, 1.06, 0.014)
    for (let j = 0; j < 6; j++) box(0x4c9984, 8.12, 1.94 + j * 0.22, 0, 0.03, 0.027, 2.04)
  }
  for (const m of [772, 773.4, 775]) {
    set(m)
    box(0xc2cdc4, 7.68, 1.78, 0, 0.72, 2.25, 1.16, 'panel')
    box(0x81928c, 7.68, 2.93, 0, 0.84, 0.08, 1.24, 'alloy')
    for (let j = 0; j < 5; j++) box(steel, 7.31, 2.48 + j * 0.053, 0, 0.034, 0.026, 0.73)
    box(dark, 7.3, 1.88, 0.41, 0.04, 0.21, 0.042)
  }
  for (let m = 556; m < 810; m += 2) {
    if (Math.abs(m - 578) < 10 || Math.abs(m - 731) < 5) continue
    set(m)
    for (const s of [-1, 1]) {
      const x = s > 0 ? 7.36 : m < 627 ? -6.56 : -3.35
      box(0x919490, x, 0.52, 0, 0.3, 1.74, 2.1, 'concrete')
      for (const h of [1.55, 1.92, 2.31]) box(metal, x, h, 0, 0.048, 0.055, 2.09)
      box(metal, x, 1.83, 0, 0.067, 1.14, 0.067)
      if (s > 0 && m < 717 && Math.abs(m - 578) > 13)
        box(0xb8b9ae, x + 0.43, 3.28, 0, 0.31, 6.65, 2.14, 'panel')
      if (s < 0 && m > 745) box(0x888b86, x - 0.3, 2.5, 0, 0.23, 3.6, 2.16, 'rib')
      if (m % 24 === 4) {
        box(0x868484, x, 4.5, 0, 0.34, 9.6, 0.34, 'post')
        for (const y of [5, 6, 7]) box(steel, x, y, 0, 1.75, 0.11, 0.12)
        for (const offset of [-0.45, 0.45]) box(0xc0c3bb, x + offset, 1.58, 1, 0.62, 1.63, 0.85, 'panel')
      }
      for (const h of [5.08, 6.08, 7.08]) box(dark, x + s * 0.65, h, 0, 0.027, 0.027, 2.1)
    }
  }
  for (let m = 560; m < 810; m += 23) {
    set(m)
    for (const x of [-6.8, 7.25]) {
      box(0x696966, x, 4, 0, 0.22, 8.36, 0.21)
      for (let j = 0; j < 5; j++) box(0xddd9c7, x, 6.4 + j * 0.13, 0, 0.32, 0.064, 0.32)
    }
    for (const y of [7.54, 8.21]) box(0x79746e, 0.22, y, 0, 14.3, 0.117, 0.15)
    for (let j = 0; j < 24; j++) {
      const x = -6.8 + j * 0.586
      bar(metal, [x, j % 2 ? 7.54 : 8.21, 0], [x + 0.586, j % 2 ? 8.21 : 7.54, 0], 0.065)
    }
    for (const x of [0, 4.2]) bar(steel, [x, 6.1, 0], [x + 1, 7.55, 0], 0.062)
  }
  // 01:40:54–01:41:15 Minami-Shinjuku.
  for (let m = 810; m < 985; m += 2) {
    set(m)
    for (const s of [-1, 1]) {
      const edge = s < 0 ? -1.67 : 5.87,
        x = edge + s * 2.04
      platform(m, edge, s, 4.1, false)
      box(0xc6c4b8, edge + s * 4, 3.27, 0, 0.16, 2.56, 2.16, 'panel')
      box(0xa2a7a5, edge + s * 3.86, 3.37, 0, 0.11, 2.57, 0.11)
      box(0xd6d4ca, x, 5.88, 0, 4.56, 0.21, 2.15, 'rib')
      box(0x706f68, x, 5.66, 0, 4.5, 0.15, 0.12)
      for (const u of [0.18, 1.14, 3.67]) box(0x76786f, edge + s * u, 5.57, 0, 0.1, 0.2, 2.13)
      box(0xfff6d9, edge + s * 1.14, 5.43, 0, 0.12, 0.072, 1.92, 'lamp')
      if ((m - 810) % 8 === 0) {
        box(0xe6e3d4, x, 3.85, 0, 0.23, 3.73, 0.26)
        box(0x666b67, x, 2.71, 0, 0.26, 1.41, 0.29)
        for (const j of [-1, 1]) bar(0xbcbdb0, [x, 4.78, 0], [x + j * 1.7, 5.66, 0], 0.112)
        box(0xf0bd34, x, 4.34, -0.15, 0.21, 0.51, 0.075)
      }
      if (m === 856 || m === 918) {
        box(0xbdb9ae, x + s * 1.17, 2.41, 0, 0.5, 0.63, 3.1)
        for (const z of [-1, 0, 1]) {
          box(0x4d818b, x + s * 1.17, 2.8, z, 0.62, 0.15, 0.92)
          box(0x60949f, x + s * 1.48, 3.12, z, 0.11, 0.67, 0.92)
        }
        box(0x678692, x + s * 1.74, 4.08, 0, 0.12, 0.99, 3.37)
        placard(m, x + s * 1.63, 4.08, 'OH 02   南新宿|Minami-Shinjuku', 3, 0.76, -s)
      }
      if ((m - 810) % 40 === 12) {
        placard(m, x, 4.79, 'OH 02   南新宿|Minami-Shinjuku', 2.38, 0.61)
        for (const j of [-1, 1]) box(metal, x + j * 0.85, 5.34, 0, 0.043, 0.59, 0.043)
      }
      if ((m - 810) % 24 === 6) {
        box(metal, x, 0.76, 0, 0.24, 2.13, 0.27)
        box(0x777871, x, 6.25, 0, 0.21, 2.88, 0.21)
      }
    }
    if ((m - 810) % 24 === 6) {
      box(steel, 2.1, 7.59, 0, 11.9, 0.17, 0.2)
      for (const x of [0, 4.2]) bar(steel, [x, 6.1, 0], [x + 0.85, 7.59, 0], 0.063)
    }
  }
}
