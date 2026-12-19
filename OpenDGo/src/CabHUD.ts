import { notches, stopTolerance, type Service, type TourView } from './PhysicsEngine'
import './cab.css'
const clock = (s: number) => new Date((s + 28080) * 1000).toISOString().slice(11, 19)
function dial(id: string, max: number, color: string) {
  return `<svg viewBox="0 0 160 160"><circle cx="80" cy="80" r="75" fill="none" stroke="#ffffff" stroke-width="2"/>${Array.from({ length: 41 }, (_, i) => `<g transform="rotate(${-130 + i * 6.5} 80 80)"><path d="M80 11v${i % 5 ? 5 : 10}" stroke="currentColor" stroke-width="${i % 5 ? 1 : 2}"/>${i % 5 ? '' : `<text transform="rotate(${130 - i * 6.5} 80 31)" x="80" y="34" fill="currentColor" font-size="9" text-anchor="middle">${(max * i) / 40}</text>`}</g>`).join('')}${id === 'km' ? '<path id="limitTick" d="M75 4H85L80 14Z" stroke="white" stroke-width="1" fill="#e44028"/>' : ''}<path id="${id}Needle" d="M77 40L80 9L83 40Z" fill="${color}"/><text id="${id}" x="80" y="91" text-anchor="middle" font-size="36" font-weight="700" fill="${color}"></text><text x="80" y="111" font-size="12" fill="currentColor" text-anchor="middle">${id === 'km' ? 'km/h' : 'BC · kPa'}</text></svg>`
}
export class CabHUD {
  root = document.createElement('div')
  audio?: AudioContext
  private following = true
  private signals: { m: number; label: HTMLElement; distance: HTMLElement; arrival?: number }[] = []
  private stopLabels: HTMLElement[] = []
  private scale = 1
  private cursor = document.createElement('i')
  horn() {
    if (this.root.querySelector('#sound')?.getAttribute('aria-pressed') === 'false') return
    const a = (this.audio ??= new AudioContext())
    void a.resume()
    for (const f of [370, 466, 554]) {
      const o = a.createOscillator(),
        g = a.createGain()
      o.frequency.value = f
      o.type = 'triangle'
      g.gain.setValueAtTime(0, a.currentTime)
      g.gain.linearRampToValueAtTime(0.1, a.currentTime + 0.04)
      g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.95)
      o.connect(g).connect(a.destination)
      o.start()
      o.stop(a.currentTime + 1)
    }
  }
  private resetFollow = () => {}
  private follow: (position: number) => void
  bindProgress(game: Service, key: string, onChange: (pause: boolean) => void) {
    const select = document.querySelector<HTMLSelectElement>('#origin')!
    game.stops
      .slice(0, -1)
      .forEach((s, i) => !s.signalOnly && select.add(new Option(s.code + '　' + s.name, String(i))))
    const status = document.getElementById('saveStatus')!
    const menu = this.root.querySelector('details')!
    const load = document.querySelector<HTMLButtonElement>('#load')!
    const name = 'OpenDGo_v1_' + encodeURIComponent(key) + '='
    const read = () =>
      document.cookie
        .split('; ')
        .find((c) => c.startsWith(name))
        ?.slice(name.length)
    const show = (prefix = '') => {
      try {
        const raw = read()
        load.disabled = !raw
        if (!raw) {
          status.textContent = '当前线路与车型暂无存档'
          return
        }
        const data = JSON.parse(decodeURIComponent(raw))
        status.textContent =
          prefix +
          game.stops[data.next].name +
          ' 方向 · ' +
          (data.train.distance / 1000).toFixed(2) +
          ' km · ' +
          clock(data.time)
      } catch {
        status.textContent = '无法读取存档，请检查 Cookie'
      }
    }
    menu.addEventListener('toggle', () => {
      if (menu.open) show()
    })
    const sync = (pause: boolean) => {
      this.resetFollow()
      select.value = String(game.origin)
      onChange(pause)
      menu.open = false
    }
    document.getElementById('begin')!.onclick = () => {
      game.startAt(Number(select.value))
      sync(false)
    }
    document.getElementById('save')!.onclick = () => {
      try {
        const value = encodeURIComponent(JSON.stringify(game.snapshot()))
        const path = new URL('.', location.href).pathname
        document.cookie =
          name +
          value +
          '; Path=' +
          path +
          '; Max-Age=15552000; SameSite=Lax' +
          (location.protocol === 'https:' ? '; Secure' : '')
        if (read() !== value) throw Error()
        show('已保存 · ')
      } catch {
        status.textContent = '保存失败，请允许本站使用 Cookie'
      }
    }
    load.onclick = () => {
      try {
        game.restore(JSON.parse(decodeURIComponent(read() ?? '')))
        sync(true)
      } catch {
        status.textContent = '存档失效或与当前线路不兼容'
      }
    }
  }
  constructor(
    game: Service,
    id: string,
    view: () => void,
    toggle: () => void,
    reset: () => void,
    tour: (seat: TourView) => void,
  ) {
    const root = this.root
    root.id = 'cab'
    root.innerHTML = `<button id="resume" hidden>已暂停 · 点击继续 / Esc</button><div class="gauges"><div class="speedFace">${dial('km', 160, '#006597')}<div class="aspects"><span id="lamp"></span><span id="aspect"></span><strong id="limit" title="当前限速"></strong></div></div>${dial('bc', 400, '#9a4905')}<div id="grade"><span id="slope"></span><span id="ats"></span><span id="points"></span></div></div>
 <div class="arrival"><div id="station"></div><div id="remaining"></div><div id="ruler"><i></i></div><div id="times"></div><div id="notice"></div></div>
 <details id="settings"><summary aria-label="驾驶设置"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path fill-rule="evenodd" d="M10 2h4l.55 2.4 1.05.44 2.1-1.3 2.76 2.76-1.3 2.1.44 1.05L22 10v4l-2.4.55-.44 1.05 1.3 2.1-2.76 2.76-2.1-1.3-1.05.44L14 22h-4l-.55-2.4-1.05-.44-2.1 1.3-2.76-2.76 1.3-2.1-.44-1.05L2 14v-4l2.4-.55.44-1.05-1.3-2.1L6.3 3.54l2.1 1.3 1.05-.44ZM16 12a4 4 0 1 0-8 0 4 4 0 1 0 8 0"/></svg></summary><div class="tools"><button id="home">返回行程选择</button><select id="routes" aria-label="切换线路" title="切换线路" hidden></select><select id="tourMode" aria-label="游戏模式和视角"><option value="manual">手动驾驶</option><option value="cab">游览模式 · 驾驶员视角</option><option value="left">游览模式 · 左侧车窗</option><option value="right">游览模式 · 右侧车窗</option></select><select id="direction" aria-label="运行方向（切换后重新发车）" title="切换方向将重新发车，请先保存当前进度"></select><select id="fleet"><option value="5000">小田急 5000形</option><option value="3000">小田急 3000形</option></select><label for="origin">发车站</label><select id="origin"></select><button id="begin">从此站出发</button><button id="save">保存进度</button><button id="load">读取存档</button><output id="saveStatus" aria-live="polite"></output><button id="mode" title="双柄模式下 W/S 控制牵引，上下键缓解或加深制动">单柄</button><button id="saloon">客室 I</button><button id="cockpit">展望 C</button><button id="view">外观 V</button><button id="hold">暂停 Esc</button><button id="reset">重开</button><button id="sound" aria-pressed="true">音效 · 开</button><button id="horn">鸣笛 Space</button><a id="credit" target="_blank" rel="noopener noreferrer" hidden></a></div></details>
 <div id="tourBar" hidden><span id="tourStatus"></span><div class="seats"><button data-seat="left">左窗</button><button data-seat="cab">驾驶员</button><button data-seat="right">右窗</button><button id="tourPause">暂停</button><button data-seat="manual">接管</button></div></div>
 <div class="lever"><div id="timetable" aria-label="可拖动时刻表"><div id="line"></div></div><div class="steps">${notches.map((n) => '<button>' + n + '</button>').join('')}</div></div>`
    const scroll = root.querySelector<HTMLElement>('#timetable')!
    const line = root.querySelector<HTMLElement>('#line')!
    this.scale = Math.max(0.32, 112 / Math.min(...game.stops.slice(1).map((st, i) => st.m - game.stops[i].m)))
    line.style.width = 128 + game.stops.at(-1)!.m * this.scale + 'px'
    game.stops.forEach((st, i) => {
      const node = document.createElement('span')
      node.style.left = 64 + st.m * this.scale + 'px'
      node.textContent = st.name
      const time = document.createElement('em')
      this.stopLabels.push(time)
      node.append(time)
      line.append(node)
      if (!i) return
      const plan = game.plans[i]
      plan.forEach(({ m, aspect }) => {
        // Arrival and departure at one kilometre share a single lamp.
        if (this.signals.at(-1)?.m === m) return
        const label = document.createElement('div')
        label.className = 'block'
        label.style.left = 64 + m * this.scale + 'px'
        label.dataset.aspect = aspect
        const distance = document.createElement('output')
        label.append(distance)
        this.signals.push({ m, label, distance, arrival: aspect === 'R' ? i : undefined })
        line.append(label)
      })
    })
    // Offset only the captions when two lights are close together.
    this.signals.forEach(({ m, distance }, i) => {
      if (!i) return
      const prev = this.signals[i - 1]
      const shift = Math.max(0, 52 - (m - prev.m) * this.scale) / 2
      if (shift) {
        distance.style.left = shift + 'px'
        prev.distance.style.left = -shift + 'px'
      }
    })
    line.append(this.cursor)
    let x = 0,
      start = 0,
      until = 0
    this.resetFollow = () => {
      this.following = true
      until = 0
    }
    scroll.onpointerdown = (e) => {
      scroll.setPointerCapture(e.pointerId)
      this.following = false
      x = e.clientX
      start = scroll.scrollLeft
    }
    scroll.onpointermove = (e) => {
      if (scroll.hasPointerCapture(e.pointerId)) scroll.scrollLeft = start + x - e.clientX
    }
    scroll.onlostpointercapture = () => {
      until = performance.now() + 8000
      this.following = true
    }
    scroll.onwheel = (e) => {
      e.preventDefault()
      scroll.scrollLeft += e.deltaX || e.deltaY
      until = performance.now() + 8000
    }
    this.follow = (position) => {
      this.cursor.style.left = position + 'px'
      if (this.following && performance.now() > until)
        scroll.scrollLeft = position - scroll.clientWidth * 0.24
    }
    const menu = root.querySelector('details')!
    document.addEventListener('pointerdown', (e) => {
      if (!menu.contains(e.target as Node)) menu.open = false
    })
    document.body.append(root)
    const mode = root.querySelector<HTMLSelectElement>('#tourMode')!
    mode.onchange = () => {
      tour(mode.value as TourView)
      mode.blur()
    }
    root
      .querySelectorAll<HTMLButtonElement>('[data-seat]')
      .forEach((button) => (button.onclick = () => tour(button.dataset.seat as TourView)))
    const fleet = root.querySelector<HTMLSelectElement>('#fleet')!
    fleet.add(new Option('江之电 · 绿米色短编组', 'enoden'))
    fleet.value = id
    fleet.onchange = () => {
      const url = new URL(location.href)
      url.searchParams.set('vehicle', fleet.value)
      location.assign(url)
    }
    root
      .querySelectorAll<HTMLButtonElement>('.steps button')
      .forEach((b, i) => (b.onclick = () => game.set(i - 9)))
    const on = (id: string, cb: () => void) => (document.getElementById(id)!.onclick = cb)
    on('mode', () => {
      game.dual = !game.dual
    })
    on('view', view)
    on('tourPause', toggle)
    on('hold', toggle)
    on('resume', toggle)
    on('reset', reset)
    on('horn', () => this.horn())
  }
  update(g: Service, paused: boolean, exterior: boolean) {
    const e = (id: string) => document.getElementById(id)!
    const t = g.train,
      r = g.remaining
    for (const [id, v, max] of [
      ['km', t.speed, 160],
      ['bc', t.pressure, 400],
    ] as const) {
      e(id).textContent = String(Math.round(v))
      e(id + 'Needle').setAttribute('transform', 'rotate(' + (-130 + Math.min(1, v / max) * 260) + ' 80 80)')
    }
    const auto = g.tour !== 'manual'
    this.root.classList.toggle('touring', auto)
    this.root.classList.toggle('windowSeat', !exterior && (g.tour === 'left' || g.tour === 'right'))
    e('tourBar').hidden = !auto
    const mode = e('tourMode') as HTMLSelectElement
    if (mode.value !== g.tour) mode.value = g.tour
    if (auto) {
      const state =
        g.phase === 'done'
          ? '已到终点 · ' + g.rating + ' · ' + g.score + ' 分'
          : paused
            ? '已暂停'
            : g.phase === 'dwell'
              ? (g.target.signalOnly ? '会车' : '停站') + ' ' + Math.ceil(g.dwell) + ' s'
              : g.correcting
                ? '倒车对标'
                : g.phase === 'emergency'
                  ? '紧急制动'
                  : '下一站'
      e('tourStatus').textContent =
        '自动驾驶 · ' + state + ' ' + g.target.name + '　' + Math.round(t.speed) + ' km/h'
      e('tourPause').textContent = paused ? '继续' : '暂停'
      this.root
        .querySelectorAll<HTMLButtonElement>('[data-seat]')
        .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.seat === g.tour && !exterior)))
    }
    this.follow(64 + t.distance * this.scale)
    this.stopLabels.forEach((label, i) => {
      const delta = g.stops[i].m - t.distance
      const m = Math.abs(delta)
      const text =
        clock(g.due[i]) +
        ' · ' +
        (delta < -0.05 ? '−' : '') +
        (m >= 1000 ? (m / 1000).toFixed(2) + ' km' : m.toFixed(m < 200 ? 1 : 0) + ' m')
      if (label.textContent !== text) label.textContent = text
    })
    e('station').parentElement!.hidden = Math.abs(r) > 200
    const line = e('line')
    for (const { m, label, distance, arrival } of this.signals) {
      const delta = m - t.distance
      const text = (delta < 0 ? '−' : '') + Math.abs(delta).toFixed(Math.abs(delta) < 100 ? 1 : 0) + ' m'
      if (distance.textContent !== text) distance.textContent = text
      const aspect =
        arrival !== undefined && arrival < g.next
          ? g.plans[arrival + 1][0].aspect
          : arrival !== undefined
            ? 'R'
            : label.dataset.aspect!
      if (label.dataset.aspect !== aspect) label.dataset.aspect = aspect
      label.classList.toggle('past', delta < 0)
      const title = aspect + ' · ' + (delta < 0 ? '后方 ' : '前方 ') + text.replace('−', '')
      if (label.title !== title) label.title = title
    }
    if (line.dataset.next !== String(g.next)) {
      line.dataset.next = String(g.next)
      line.querySelectorAll('span').forEach((node, i) => node.classList.toggle('target', i === g.next))
    }
    e('slope').textContent = '坡度 ' + (t.grade > 0 ? '+' : '') + t.grade.toFixed(1) + '‰'
    e('points').textContent = '积分 ' + g.score
    const warning =
      g.phase === 'run' && !g.waiting && !g.correcting && t.speed > 5 && t.speed > g.supervision - 3
    e('ats').className = g.ats || g.phase === 'emergency' ? 'intervene' : warning ? 'warn' : ''
    const protection =
      g.phase === 'emergency'
        ? '紧急制动'
        : g.ats
          ? '自动制动 B8'
          : warning
            ? '请减速 ' + Math.floor(g.supervision)
            : '监控中'
    e('ats').textContent =
      g.clearance < 500 && !g.ats
        ? g.signal === 'R'
          ? '前车占用 · 等待放行'
          : '前方红灯 · ' + Math.ceil(g.clearance) + ' m'
        : g.protection + ' · ' + protection + (g.deductions ? ' −' + g.deductions : '')
    e('aspect').textContent = g.signal + ' ' + { G: '进行', Y: '减速', YY: '注意', R: '停止' }[g.signal]
    e('lamp').className = g.signal
    e('limitTick').setAttribute(
      'transform',
      'rotate(' + (-130 + Math.min(1, g.limit / 160) * 260) + ' 80 80)',
    )
    e('limit').setAttribute('aria-label', '限速 ' + g.limit + ' 公里每小时')
    e('limit').textContent = String(g.limit)
    e('limit').className = t.speed > g.limit + 1 ? 'over' : ''
    e('station').textContent = g.target.code + '　' + g.target.name
    e('remaining').textContent =
      (r < 0 ? '越标 ' : '停目 ') + Math.abs(r).toFixed(Math.abs(r) < 200 ? 1 : 0) + ' m'
    e('ruler').hidden = r > 150
    e('ruler').firstElementChild!.setAttribute(
      'style',
      'left:' + Math.min(100, Math.max(0, (150 - r) / 1.5)) + '%',
    )
    e('times').textContent = '应到 ' + clock(g.due[g.next]) + '　现在 ' + clock(g.time)
    e('notice').textContent = paused
      ? '已暂停'
      : g.phase === 'emergency'
        ? t.speed > 0
          ? '越标 · 紧急制动'
          : '点击或 R 倒车对标'
        : g.correcting
          ? '倒车对标 · 自动制动'
          : r < -stopTolerance
            ? t.speed > 0
              ? '越标 · 请停车'
              : '点击或 R 倒车对标'
            : g.phase === 'done'
              ? '全程完成 · ' +
                g.rating +
                ' · ' +
                g.score +
                ' / ' +
                (g.next - g.origin) * 100 +
                ' 分 · ' +
                g.message
              : g.phase === 'dwell'
                ? Math.ceil(g.dwell) + (g.target.signalOnly ? ' s 后会车放行 · ' : ' s 后关门 · ') + g.message
                : t.speed > g.limit + 1
                  ? '超速 · 请制动'
                  : ''
    e('notice').hidden = !e('notice').textContent
    e('notice').onclick = () => {
      if (!paused) g.correct()
    }
    e('resume').hidden = !paused
    e('hold').textContent = paused ? '继续 Esc' : '暂停 Esc'
    e('mode').textContent = g.dual ? '双柄' : '单柄'
    e('view').textContent = exterior ? '驾驶 V' : '外观 V'
    this.root
      .querySelectorAll('.steps button')
      .forEach((b, i) => b.classList.toggle('active', i === t.notch + 9))
  }
}
