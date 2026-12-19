import './departure.css'
import { schedule } from './Schedule'
import { CatmullRomCurve3, Vector3 } from 'three'

type Stop = { name: string; code: string; m: number; signalOnly?: boolean }
type Route = { title: string; id: string; direction: string; stations: Stop[]; alignment: string }
async function load(id: string) {
  const base = './routes/' + id + '/'
  const route: Route = await (await fetch(base + 'route.json')).json()
  const points: number[][] = await (await fetch(base + route.alignment)).json()
  const curve = new CatmullRomCurve3(points.map((v) => new Vector3().fromArray(v)))
  curve.arcLengthDivisions = 16000
  const length = curve.getLength()
  const xs = points.map((p) => p[0]),
    zs = points.map((p) => p[2])
  const x0 = Math.min(...xs),
    z0 = Math.min(...zs)
  const scale = 530 / (Math.max(...xs) - x0)
  const project = (m: number) => {
    const { x, z } = curve.getPointAt(Math.min(1, m / length))
    return [68 + (x - x0) * scale, 55 + (z - z0) * scale]
  }
  const path = Array.from({ length: 501 }, (_, i) =>
    project((length * i) / 500)
      .map((n) => n.toFixed(1))
      .join(','),
  ).join(' ')
  return { ...route, project, path }
}
const NS = 'http://www.w3.org/2000/svg'
function svg(tag: string, attrs: Record<string, string | number>, label = '') {
  const node = document.createElementNS(NS, tag)
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v))
  node.textContent = label
  return node
}
// Cartographic label offsets only. All dots stay at the simulated chainages.
const offsets: Record<string, number[][]> = {
  odakyu: [
    [-18, -10],
    [-20, -5],
    [-20, -2],
    [14, 17],
    [-8, -22],
    [13, 23],
    [-14, -24],
    [14, 28],
    [-13, -28],
    [13, 34],
    [-12, -33],
    [14, 33],
    [-12, -36],
    [14, 36],
    [-15, -33],
    [-14, -20],
    [18, 0],
    [20, 4],
    [18, 19],
  ],
  enoden: [
    [9, -19],
    [12, 31],
    [-10, -29],
    [-12, -27],
    [6, 32],
    [0, 32],
    [4, -28],
    [0, 33],
    [12, -25],
    [-2, 33],
    [16, -1],
    [16, 0],
    [16, 0],
    [16, 0],
    [16, 0],
  ],
}
export async function departure() {
  const q = new URLSearchParams(location.search)
  if (q.has('route') || q.has('survey')) return
  const [oh, en] = await Promise.all(['odakyu', 'enoden'].map(load))
  const tickets = [
    { line: oh, kind: 'local', label: '普通', ink: '#146398', paper: '#e1f2fc' },
    { line: oh, kind: 'express', label: '急行', ink: '#99412e', paper: '#fce7da' },
    { line: en, kind: 'local', label: '普通', ink: '#11644e', paper: '#dcf4e5' },
  ]
  const panel = document.createElement('main')
  panel.id = 'departure'
  panel.innerHTML = `<div class="land"></div><article><em>OpenDGo</em><div class="chart"><svg viewBox="0 0 672 465" role="img"></svg><div class="summary"></div></div></article><div class="pile" aria-label="选择列车"></div>`
  const pile = panel.querySelector<HTMLElement>('.pile')!
  const map = panel.querySelector('svg')!
  let selected = 0,
    seat = 'manual'
  const directions = new Map([
    [oh, oh.direction],
    [en, en.direction],
  ])
  function preview(i: number) {
    const { line, kind, label, ink } = tickets[i]
    const stops = line.stations.filter((s) => !s.signalOnly)
    const calls = schedule(stops, kind)
    if (directions.get(line) !== line.direction) calls.reverse()
    panel.style.setProperty('--ink', ink)
    panel.dataset.line = line.id
    map.setAttribute('aria-label', calls.map((s) => s.name).join(' → '))
    map.replaceChildren(
      svg('polyline', { points: line.path, class: 'outline' }),
      svg('polyline', { points: line.path }),
    )
    calls.forEach((s, j) => {
      const [x, y] = line.project(s.m)
      const [dx, dy] = offsets[line.id][stops.indexOf(s)]
      const end = !j || j === calls.length - 1
      const group = svg('g', { class: end ? 'terminal' : 'stop' })
      group.append(
        svg('line', { x1: x, y1: y, x2: x + dx * 0.8, y2: y + dy * 0.8 }),
        svg('circle', { cx: x, cy: y, r: end ? 8 : 4.6 }),
        svg(
          'text',
          { x: x + dx, y: y + dy + 5, 'text-anchor': dx < 0 ? 'end' : dx > 0 ? 'start' : 'middle' },
          s.name,
        ),
      )
      if (!j) group.append(svg('circle', { cx: x, cy: y, r: 3, class: 'start' }))
      map.append(group)
    })
    panel.querySelector('.summary')!.textContent =
      label + '　·　' + calls.length + ' 站　·　' + (line.stations.at(-1)!.m / 1000).toFixed(2) + ' km'
  }
  const cards = tickets.map(({ line, kind, label, ink, paper }, i) => {
    const card = document.createElement('section')
    card.style.setProperty('--print', ink)
    card.style.setProperty('--paper', paper)
    card.innerHTML = `<button type="button" class="face"><span class="ticketTitle"><strong>${line.title}</strong><b>${label}</b></span><span class="journey"></span><span class="fine">乗車券　｜　当日限り有効 <i>${line === en ? 'EN' : 'OH'} 00${i + 1}</i></span></button>
   <form><label>方面<select name="direction"></select></label><label>模式<select name="seat"><option value="manual">手动驾驶</option><option value="cab">游览 · 驾驶室</option><option value="left">游览 · 左窗</option><option value="right">游览 · 右窗</option></select></label><label>光照<select name="light"><option value="day">白昼</option><option value="sunset">夕照</option></select></label><label>天气<select name="weather"><option value="clear">晴朗</option><option value="rain">小雨</option><option value="fog">薄雾</option></select></label><button>开始行程　→</button></form>`
    const face = card.querySelector('button')!
    const [dir, mode] = card.querySelectorAll('select')
    const a = line.stations[0].name,
      b = line.stations.at(-1)!.name
    for (const v of ['down', 'up'])
      dir.add(new Option((v === 'up' ? '上行' : '下行') + ' · ' + (v === line.direction ? b : a), v))
    face.onclick = () => {
      selected = i
      update()
    }
    card.onpointerenter = (e) => {
      if (e.pointerType === 'mouse') preview(i)
    }
    card.onpointerleave = () => preview(selected)
    dir.onchange = () => {
      directions.set(line, dir.value)
      update()
    }
    mode.onchange = () => {
      seat = mode.value
    }
    pile.append(card)
    return { card, face, dir, mode, a, b, line, kind }
  })
  function update() {
    cards.forEach(({ card, face, dir, mode, a, b, line }, i) => {
      const active = selected === i
      card.classList.toggle('open', active)
      face.setAttribute('aria-expanded', String(active))
      dir.value = directions.get(line)!
      mode.value = seat
      card.querySelector('form')!.hidden = !active
      card.querySelector('.journey')!.textContent =
        dir.value === line.direction ? a + '　→　' + b : b + '　→　' + a
    })
    preview(selected)
  }
  update()
  document.body.append(panel)
  await new Promise<void>((resolve) => {
    for (const { card, line, kind, dir } of cards)
      card.querySelector('form')!.onsubmit = (e) => {
        e.preventDefault()
        const url = new URL(location.href)
        for (const [k, v] of Object.entries({
          route: line.id,
          direction: dir.value,
          service: kind,
          seat,
          ...Object.fromEntries(new FormData(card.querySelector('form')!).entries()),
        }))
          url.searchParams.set(k, String(v))
        history.replaceState(null, '', url)
        panel.remove()
        resolve()
      }
  })
}
