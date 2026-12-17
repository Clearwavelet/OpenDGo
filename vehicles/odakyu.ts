import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
export const fleet = {
  '5000': { cars: 10, blue: 0x128abc, trim: 0x233a75 },
  '3000': { cars: 8, blue: 0x23579a, trim: 0x23579a },
}
export function consist(id: keyof typeof fleet) {
  const { cars, blue, trim } = fleet[id]
  const modern = id === '5000'
  function car(cab: boolean) {
    const parts = new Map<number, T.BufferGeometry[]>()
    function add(g: T.BufferGeometry, c: number, x: number, y: number, z: number) {
      g.translate(x, y, z)
      if (!parts.has(c)) parts.set(c, [])
      parts.get(c)!.push(g)
    }
    const box = (c: number, x: number, y: number, z: number, w: number, h: number, l: number) =>
      add(new T.BoxGeometry(w, h, l), c, x, y, z)
    const metal = 0xc3cace,
      dark = 0x263038,
      glass = 0x163442
    box(metal, 0, 2.31, 0, 2.83, 2.55, 19.64)
    box(0x868e94, 0, 3.66, 0, 2.66, 0.19, 19.52)
    box(0x727b83, 0, 3.94, 0, 1.82, 0.38, 6)
    for (let k = -6; k <= 6; k++) box(dark, 0, 4.14, k * 0.4, 1.45, 0.02, 0.09)
    for (const z of [-7, 7]) {
      box(dark, 0, 0.65, z, 2.24, 0.52, 3.3)
      for (const dz of [-1.05, 1.05])
        for (const s of [-1, 1])
          add(
            new T.CylinderGeometry(0.43, 0.43, 0.16, 20).rotateZ(Math.PI / 2),
            0x404347,
            s * 0.59,
            0.43,
            z + dz,
          )
    }
    for (let i = -2; i <= 2; i++) box(0x555c61, 0, 0.7, i * 1.93, 2, 0.65, 1.7)
    for (const s of [-1, 1]) {
      for (const z of [-7, -2.33, 2.33, 7]) {
        box(0x717d85, s * 1.423, 2.19, z, 0.03, 2.18, 1.5)
        for (const j of [-1, 1]) {
          box(metal, s * 1.45, 2.19, z + j * 0.36, 0.02, 2.12, 0.69)
          box(glass, s * 1.465, 2.58, z + j * 0.36, 0.022, 1.02, 0.51)
        }
      }
      for (const z of [-4.66, 0, 4.66]) {
        box(dark, s * 1.43, 2.58, z, 0.05, 1.22, 2.83)
        for (const j of [-1, 1]) box(glass, s * 1.46, 2.58, z + j * 0.68, 0.02, 1.13, 1.31)
      }
      box(blue, s * 1.48, 1.68, 0, 0.02, 0.22, 19.64)
      box(trim, s * 1.48, modern ? 1.49 : 3.41, 0, 0.02, 0.08, 19.64)
    }
    if (cab) {
      box(modern ? 0xe7eeef : metal, 0, 2.15, 9.88, 2.86, 2.86, 0.23)
      box(dark, 0, 2.79, 10, 2.7, 1.62, 0.08)
      for (const s of [-1, 1]) {
        box(glass, s * 0.84, 2.71, 10.05, 0.86, 1.07, 0.04)
        box(0xfff6dc, s * 1.16, 1.33, 10.04, 0.25, 0.14, 0.12)
        box(blue, s * 0.88, 1.78, 10.05, 1.05, 0.23, 0.08)
        box(trim, s * 0.88, 1.62, 10.05, 1.05, 0.06, 0.08)
      }
      box(modern ? dark : metal, 0, 2.16, 10.06, 0.76, 2.37, 0.04)
      box(glass, 0, 2.73, 10.09, 0.63, 1.05, 0.03)
      for (const s of [-1, 1]) {
        box(0x101722, s * 0.86, 3.37, 10.06, 0.85, 0.24, 0.034)
        box(0x30383f, s * 0.83, 2.17, 10.09, 0.74, 0.026, 0.026)
        box(0x343c46, s * 1.2, 1.34, 10.05, 0.38, 0.29, 0.06)
        box(0x28333d, s * 0.9, 1.04, 10.08, 0.86, 0.09, 0.09)
        add(
          new T.CylinderGeometry(0.083, 0.083, 0.049, 20).rotateX(Math.PI / 2),
          0xfffdd3,
          s * 1.18,
          1.34,
          10.14,
        )
      }
      if (modern) {
        box(0xe8eff2, 0, 1.45, 10.12, 0.76, 0.88, 0.04)
        for (const s of [-1, 1]) {
          box(0x111924, 1.29 * s, 2.25, 10.13, 0.19, 1.96, 0.08)
          box(0xfffdd3, 1.29 * s, 2.07, 10.19, 0.048, 1.25, 0.04)
          for (let k = 0; k < 6; k++)
            box(blue, s * (0.46 + k * 0.123), 1.78 - 0.012 * k * k, 10.14, 0.127, 0.16, 0.03)
        }
      }
      box(0x72828b, 0, 0.97, 10.05, 2.73, 0.27, 0.1)
      box(dark, 0, 0.81, 10.04, 0.49, 0.29, 0.39)
    }
    const group = new T.Group()
    if (cab) {
      const canvas = document.createElement('canvas')
      canvas.width = 768
      canvas.height = 96
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#0c1216'
      ctx.fillRect(0, 0, 768, 96)
      ctx.fillStyle = '#dcf5ff'
      ctx.font = 'bold 67px sans-serif'
      ctx.fillText('各停', 18, 74)
      ctx.fillStyle = '#ffb84e'
      ctx.fillText('向ヶ丘遊園', 189, 74)
      const map = new T.CanvasTexture(canvas)
      map.colorSpace = T.SRGBColorSpace
      const led = new T.Mesh(new T.PlaneGeometry(1.65, 0.205), new T.MeshBasicMaterial({ map }))
      led.position.set(0, 3.39, 10.12)
      group.add(led)
    }
    for (const [color, list] of parts) {
      const mesh = new T.Mesh(
        mergeGeometries(list),
        new T.MeshStandardMaterial({
          color,
          emissive: color === 0xfffdd3 ? color : 0,
          metalness: 0.32,
          roughness: color === glass ? 0.18 : 0.5,
        }),
      )
      group.add(mesh)
    }
    return group
  }
  const trailer = car(false),
    head = car(true)
  return Array.from({ length: cars }, (_, i) => (i === 0 || i === cars - 1 ? head : trailer).clone())
}
