import * as T from 'three'
import { fittings } from './Details'

// Passenger fittings are in rail-relative metres, like the coach shell.
export function saloon(parent: T.Group, id: string, head: boolean, w: number, l: number) {
  const short = id === 'enoden',
    modern = id === '5000'
  const room = new T.Group()
  room.name = 'saloon'
  const { box, rod, add, finish } = fittings(room)
  const wall = short ? 0xe2dfca : 0xe5e3de,
    steel = 0x989ea2,
    rail = 0xc2c7ca
  const fabric = short ? 0x426e65 : modern ? 0x426586 : 0x795565
  const end = head ? l - 1.89 : l - 0.09
  box(0x777978, 0, 1.176, 0, 2 * w - 0.04, 0.032, l * 2 - 0.04)
  box(wall, 0, 3.414, 0, 2 * w - 0.04, 0.038, 2 * l - 0.04)
  for (const z of [-l + 0.06, end]) {
    box(wall, 0, 2.29, z, 2 * w - 0.06, 2.25, 0.086)
    for (const k of [-1, 1]) {
      box(steel, 0, 2.229, z + k * 0.047, 0.84, 2.074, 0.026)
      box(0x383e40, 0, 2.588, z + k * 0.066, 0.665, 1.06, 0.03)
      box(0x334550, 0, 2.588, z + k * 0.089, 0.611, 0.994, 0.026, 0, 2)
      box(0xede8d8, 0, 3.221, z + k * 0.067, 0.67, 0.1, 0.028)
      box(0x303235, 0.353, 2.108, z + k * 0.086, 0.042, 0.231, 0.036)
    }
  }
  for (let z = -l + 2.55; z < end - 1.2; z += 3.75) {
    rod(steel, [-0.596, 3.377, z], [0.596, 3.377, z], 0.013)
    rod(steel, [-0.38, 3.057, z], [0.38, 3.057, z], 0.006)
  }
  for (let z = -l + 1.16; z < end - 0.75; z += 2.26) {
    box(0xbfc2bc, 0, 3.378, z, 0.673, 0.031, 1.96)
    for (let j = -5; j <= 5; j++) box(0x686f71, j * 0.047, 3.359, z, 0.014, 0.009, 1.47)
  }
  for (const k of [-1, 1]) {
    const x = k * (w - 0.35)
    box(0xefa938, k * (w - 0.62), 1.198, 0, 0.055, 0.01, l * 2 - 0.18)
    box(wall, k * (w - 0.055), 1.557, 0, 0.05, 0.724, l * 2 - 0.16)
    box(wall, k * (w - 0.117), 3.279, 0, 0.226, 0.248, l * 2 - 0.12, 0.025)
    // Light diffusers and suspended luggage racks.
    box(steel, k * 0.585, 3.366, 0, 0.225, 0.062, 2 * l - 0.23)
    for (let z = -l + 0.965; z < end - 0.69; z += 1.81)
      box(0xfff6d9, k * 0.585, 3.328, z, 0.146, 0.02, 1.738, 0, 3)
    rod(rail, [k * 0.586, 3.09, -l + 0.18], [k * 0.586, 3.09, end - 0.12], 0.02)
    for (let i = 0; i < 4; i++)
      rod(
        steel,
        [k * (w - 0.41 + i * 0.092), 3.085, -l + 0.16],
        [k * (w - 0.41 + i * 0.092), 3.085, end - 0.12],
        0.013,
      )
    for (let z = -l + 0.6; z < end; z += 1.58) {
      rod(steel, [k * 0.586, 3.08, z], [k * 0.586, 3.362, z], 0.018)
      rod(steel, [k * (w - 0.45), 3.078, z], [k * (w - 0.14), 3.285, z], 0.019)
    }
    for (let z = -l + 0.52; z < end - 0.2; z += 0.433) {
      box(0xe8e6da, k * 0.586, 2.956, z, 0.018, 0.268, 0.038)
      add(
        new T.TorusGeometry(0.069, 0.011, 5, 16).rotateY(Math.PI / 2),
        modern ? 0xe5e2d5 : 0xe3ac45,
        k * 0.586,
        2.77,
        z,
      )
    }
    for (const z of short ? [-3.72, 3.72] : [-7, -2.33, 2.33, 7]) {
      box(0xb9b9b6, k * (w - 0.04), 1.609, z, 0.09, 0.85, 1.47)
      box(0x444648, k * (w - 0.094), 1.6, z, 0.014, 0.814, 0.022)
      box(0x383e41, k * (w - 0.241), 3.265, z, 0.04, 0.19, 1.19)
      box(0xf1eee4, k * (w - 0.266), 3.264, z, 0.017, 0.142, 1.122, 0, 3)
      box(short ? 0x238169 : 0x2a83b4, k * (w - 0.28), 3.265, z, 0.015, 0.014, 1.02, 0, 3)
      for (let i = -5; i <= 5; i++) box(0x233b48, k * (w - 0.294), 3.265, z + 0.097 * i, 0.013, 0.038, 0.012)
    }
    const benches = short
      ? [
          [0, 12],
          [-5.28, 3],
          [5.28, 3],
        ]
      : [
          [-4.66, 6],
          [0, 6],
          [4.66, 6],
          [-8.77, 4],
          [8.77, 4],
        ]
    for (const [center, n] of benches) {
      if (center > end) continue
      const length = n * 0.46
      box(0x95989b, x, 1.429, center, 0.502, 0.321, length)
      for (let i = 0; i < n; i++) {
        const z = center + (i - (n - 1) / 2) * 0.46
        const color = i === 0 && center < -5 ? 0x94617b : fabric
        box(steel, x, 1.568, z - 0.21, 0.484, 0.025, 0.009)
        box(color, x, 1.619, z, 0.552, 0.119, 0.453, 0.05)
        box(color, k * (w - 0.139), 1.869, z, 0.116, 0.527, 0.455, 0.048, 0, -k * 0.125)
      }
      for (const j of [-1, 1]) {
        const z = center + j * (length / 2 + 0.012)
        box(wall, x, 1.761, z, 0.62, 0.593, 0.039, 0.018)
        rod(steel, [k * (w - 0.607), 1.226, z], [k * (w - 0.607), 3.095, z], 0.02)
        rod(0xffaa32, [k * (w - 0.607), 1.99, z], [k * (w - 0.607), 2.418, z], 0.023, 0)
      }
    }
  }
  finish()
  // Approximate the continuous ceiling lighting without per-seat point lights.
  for (const mesh of room.children)
    if (mesh instanceof T.Mesh && mesh.material.isMeshStandardMaterial) {
      const material = mesh.material
      material.onBeforeCompile = (shader: T.WebGLProgramParametersWithUniforms) => {
        shader.vertexShader =
          'varying vec3 coachPoint;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\ncoachPoint=position;',
          )
        shader.fragmentShader =
          'varying vec3 coachPoint;\n' +
          shader.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            `
      #include <emissivemap_fragment>
      vec3 p=coachPoint;
      if(p.y<1.21){
       vec2 st=floor(p.xz*310.);
       vec3 h=fract(st.xyx*.1031);
       h+=dot(h,h.yzx+33.33);
       float fleck=fract((h.x+h.y)*h.z);
       diffuseColor.rgb*=(.88+.22*fleck)*(1.-.36*smoothstep(.51,1.06,abs(p.x)));
      }else if(p.y<2.14 && abs(p.x)>.57 && max(diffuseColor.b,diffuseColor.g)>diffuseColor.r*1.22){
       vec2 uv=vec2(p.x+p.y,p.z);
       float thread=sin(uv.x*385.)*cos(uv.y*440.);
       float stitch=abs(fract(uv.y*12.)-.5);
       diffuseColor.rgb*=.92+.075*thread+.16*smoothstep(.445,.49,stitch);
      }
      totalEmissiveRadiance += diffuseColor.rgb * .49;
    `,
          )
      }
    }
  adverts(room, short, end, l)
  parent.add(room)
}

// A single atlas of fictional in-car notices, reused by both sides of every car.
const notices = new Map<boolean, T.CanvasTexture>()
function noticeMap(local: boolean) {
  const existing = notices.get(local)
  if (existing) return existing
  const paper = document.createElement('canvas')
  paper.width = 1024
  paper.height = 512
  const pen = paper.getContext('2d')!
  const cards = local
    ? ['湘南の海へ', '鎌倉さんぽ', '江の島日和', '沿線案内']
    : ['新宿から、旅へ', '週末の散歩道', '沿線だより', '各駅停車']
  cards.forEach((title, i) => {
    const x = (i % 2) * 512,
      y = Math.floor(i / 2) * 256
    pen.save()
    pen.translate(x, y)
    pen.fillStyle = ['#266b95', '#ded5ad', '#e4efec', '#307161'][i]
    pen.fillRect(0, 0, 512, 256)
    pen.fillStyle = '#f3b677'
    pen.beginPath()
    pen.arc(409, 68, 38, 0, 7)
    pen.fill()
    for (let n = 0; n < 3; n++) {
      pen.fillStyle = ['#94bbc2', '#488ea0', '#174f62'][n]
      pen.beginPath()
      pen.moveTo(0, 256)
      for (let j = 0; j <= 512; j += 4) pen.lineTo(j, 161 + 30 * n + 23 * Math.cos(j * 0.017 + i + n))
      pen.lineTo(512, 256)
      pen.fill()
    }
    pen.fillStyle = i === 0 || i === 3 ? '#fffbe3' : '#16475d'
    pen.font = 'bold 48px sans-serif'
    pen.fillText(title, 22, 81, 340)
    pen.font = 'bold 19px sans-serif'
    pen.fillText(local ? 'SHONAN   /   ENODEN' : 'ODAKYU   /   LINE GUIDE', 25, 116)
    pen.restore()
  })
  const map = new T.CanvasTexture(paper)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  notices.set(local, map)
  return map
}
function adverts(room: T.Group, local: boolean, end: number, l: number) {
  const centers: number[] = []
  for (let z = -l + 2.55; z < end - 1.2; z += 3.75) centers.push(z)
  const geo = new T.PlaneGeometry(0.76, 0.318)
  const boards = new T.InstancedMesh(
    geo,
    new T.MeshBasicMaterial({ map: noticeMap(local), side: T.DoubleSide }),
    centers.length,
  )
  const shift = new T.InstancedBufferAttribute(new Float32Array(centers.length * 2), 2)
  centers.forEach((z, i) => {
    boards.setMatrixAt(i, new T.Matrix4().makeTranslation(0, 3.216, z))
    shift.setXY(i, (i % 2) / 2, Math.floor((i % 4) / 2) / 2)
  })
  geo.setAttribute('shift', shift)
  boards.material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec2 shift;\n' +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        '#include <uv_vertex>\n vMapUv = shift + vMapUv*.5;',
      )
  }
  room.add(boards)
}
