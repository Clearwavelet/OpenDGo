// Draw the map ground and the simulated track datum on the same vertical scale.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { Vector3, CatmullRomCurve3 } from 'three'
const read = (p) => JSON.parse(readFileSync(p, 'utf8'))
const dir = process.env.OPENDGO_PROJECT || read('opendgo.json').project
const cfg = read(join(dir, 'project.json'))
const manifest = read(join(dir, 'package/route.json'))
const ground = read(join(dir, 'source/data/ground.json'))
const line = new CatmullRomCurve3(
  read(join(dir, 'package', manifest.alignment)).map((p) => new Vector3(...p)),
)
line.arcLengthDivisions = 16000
const length = line.getLength()
const x = (m) => Math.round(65 + (1220 * m) / length)
const y = (h) => Math.round(424 - h * 5.3)
const tags = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="1360" height="455" viewBox="0 0 1360 455" font-family="system-ui,sans-serif" font-size="13" fill="#294358"><rect width="100%" height="100%" fill="#f7fafc"/>',
]
function label(px, py, text, attrs = '') {
  tags.push(`<text x="${px}" y="${py}" ${attrs}>${text}</text>`)
}
label(
  34,
  38,
  manifest.stations[0].name + ' → ' + manifest.stations.at(-1).name + ' · 线路纵断面',
  'font-size="23" font-weight="bold"',
)
label(510, 37, '■  模拟轨道基准高程（估算）', 'fill="#0969b3"')
label(741, 37, '■  地理院 DEM 地表中线', 'fill="#518557"')
label(947, 37, '■  覆盖区间', 'fill="#8e70b8"')
label(1090, 37, '纵向夸张显示 · 单位 m')
for (const [a, b] of manifest.lighting?.tunnels || [])
  tags.push(`<rect x="${x(a)}" y="130" width="${x(b) - x(a)}" height="242" fill="#e9e3f7"/>`)
for (let h = 10; h <= 55; h += 5) {
  tags.push(`<path d="M65 ${y(h)}H1285" stroke="#d6e0e6"/>`)
  label(33, y(h) + 4, h)
}
for (const { name, m } of manifest.stations) {
  tags.push(`<path d="M${x(m)} 125V376" stroke="#b5c7d4" stroke-dasharray="3 5"/>`)
  label(0, 0, name, `transform="translate(${x(m)},119) rotate(-48)"`)
}
for (let m = 0; m <= length; m += 1000) label(x(m), 397, m / 1000, 'text-anchor="middle"')
label(1285, 397, 'km')
for (const [pts, color, width] of [
  [ground.map((r) => [r[0], r[4]]), '#518557', 1.7],
  [ground.map(([m]) => [m, cfg.origin.alt + line.getPointAt(Math.min(1, m / length)).y]), '#0969b3', 3],
]) {
  tags.push(
    `<polyline points="${pts.map(([s, h]) => x(s) + ',' + y(h)).join(' ')}" fill="none" stroke="${color}" stroke-width="${width}"/>`,
  )
}
label(
  65,
  435,
  '数据来源　国土数値情報 N02 · 国土地理院 DEM5A / DEM10B　｜　平面里程与三维弧长略有差异。蓝线为场景基准线，非实测轨顶高程。',
)
mkdirSync(join(dir, 'output/route'), { recursive: true })
writeFileSync(join(dir, 'output/route/profile.svg'), tags.join('\n') + '</svg>')
