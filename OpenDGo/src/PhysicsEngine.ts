export const stopTolerance = 5
export type TourView = 'manual' | 'cab' | 'left' | 'right'
export const notches = ['EB', 'B8', 'B7', 'B6', 'B5', 'B4', 'B3', 'B2', 'B1', 'N', 'P1', 'P2', 'P3', 'P4']
export class PhysicsEngine {
  distance = 0
  v = 0
  notch = 0
  brake = 0
  grade = 0
  private history = Array<number>(35).fill(0)
  private cursor = 0
  snapshot() {
    const { distance, v, notch, brake, history, cursor } = this
    return { distance, v, notch, brake, history: history.slice(), cursor }
  }
  restore(data: ReturnType<PhysicsEngine['snapshot']>) {
    const { distance, v, notch, brake, history, cursor } = data
    const validBrake = (x: number) => Number.isFinite(x) && x >= 0 && x <= 4.5
    if (
      !Number.isFinite(distance) ||
      distance < 0 ||
      !Number.isFinite(v) ||
      v < 0 ||
      v > 200 ||
      !Number.isInteger(notch) ||
      notch < -9 ||
      notch > 4 ||
      !validBrake(brake) ||
      !Array.isArray(history) ||
      history.length !== 35 ||
      !history.every(validBrake) ||
      !Number.isInteger(cursor) ||
      cursor < 0 ||
      cursor >= 35
    )
      throw Error('车辆存档无效')
    Object.assign(this, { distance, v, notch, brake, history: history.slice(), cursor })
  }
  get speed() {
    return this.v * 3.6
  }
  get pressure() {
    return Math.round((this.brake * 400) / 4.5)
  }
  step(slope: number, direction = 1, cap = Infinity) {
    this.grade = (1000 * slope) / Math.sqrt(Math.max(1e-6, 1 - slope * slope))
    const n = this.notch
    const request = n === -9 ? 4.5 : n < 0 ? 0.6 + ((-n - 1) * 3.2) / 7 : 0
    this.brake = n === -9 ? 4.5 : this.history[this.cursor]
    this.history[this.cursor] = request
    this.cursor = (this.cursor + 1) % 35
    const power = n > 0 && !this.brake ? (1.2 + 0.7 * (n - 1)) * Math.min(1, 60 / Math.max(this.speed, 1)) : 0
    const a = (power - this.brake) / 3.6 - 0.012 - 0.00018 * this.v * this.v - 9.80665 * slope * direction
    const next = Math.min(cap, Math.max(0, this.v + a * 0.01))
    this.distance += direction * (this.v + next) * 0.005
    this.v = next
  }
}
type Stop = { name: string; code: string; m: number; due?: number; dwell?: number; signalOnly?: boolean }
export class Service {
  train = new PhysicsEngine()
  stops: Stop[]
  limits: number[][]
  next = 1
  time = 0
  due: number[] = [0]
  score = 0
  phase: 'ready' | 'run' | 'dwell' | 'emergency' | 'done' = 'ready'
  message = ''
  dwell = 0
  accumulator = 0
  waiting = false
  private penalty = 0
  private previousScore = 0
  constructor(stops: Stop[], limits: number[][]) {
    this.stops = stops
    this.limits = limits
    for (let i = 1; i < stops.length; i++) {
      const v = this.lineSpeed(stops[i - 1].m) / 3.6
      const d = stops[i].m - stops[i - 1].m
      this.plans[i] = this.signalPlan(i)
      this.due.push(stops[i].due ?? this.due[i - 1] + (i > 1 ? 8 : 0) + Math.ceil(d / v + v * 1.3 + 10))
    }
  }
  tour: TourView = 'manual'
  origin = 0
  startAt(index: number) {
    if (!Number.isInteger(index) || index < 0 || index >= this.stops.length - 1) throw Error('起点无效')
    const fresh = new Service(this.stops, this.limits)
    fresh.dual = this.dual
    fresh.tour = this.tour
    fresh.origin = index
    fresh.next = index + 1
    fresh.train.distance = this.stops[index].m
    fresh.time = this.due[index] + (index ? (this.stops[index].dwell ?? 8) : 0)
    Object.assign(this, fresh)
  }
  snapshot() {
    const {
      origin,
      next,
      time,
      score,
      phase,
      message,
      dwell,
      accumulator,
      waiting,
      penalty,
      previousScore,
      dual,
      correcting,
    } = this
    return {
      origin,
      next,
      time,
      score,
      phase,
      message,
      dwell,
      accumulator,
      waiting,
      penalty,
      previousScore,
      dual,
      correcting,
      tour: this.tour,
      target: this.target.m,
      train: this.train.snapshot(),
    }
  }
  restore(data: ReturnType<Service['snapshot']>) {
    const {
      origin,
      next,
      time,
      score,
      phase,
      message,
      dwell,
      accumulator,
      waiting,
      penalty,
      previousScore,
      dual,
      correcting,
    } = data
    const tour = data.tour ?? 'manual'
    const train = new PhysicsEngine()
    train.restore(data.train)
    if (
      !['manual', 'cab', 'left', 'right'].includes(tour) ||
      !Number.isInteger(origin) ||
      origin < 0 ||
      !Number.isInteger(next) ||
      next <= origin ||
      next >= this.stops.length ||
      this.stops[next].m !== data.target ||
      train.distance < this.stops[next - 1].m - stopTolerance ||
      train.distance > data.target + 3000 ||
      !['ready', 'run', 'dwell', 'done', 'emergency'].includes(phase) ||
      (phase === 'dwell' && next === this.stops.length - 1) ||
      (phase === 'done' && next !== this.stops.length - 1) ||
      ![time, score, dwell, accumulator, penalty, previousScore].every(Number.isFinite) ||
      time < 0 ||
      Math.abs(accumulator) > 0.011 ||
      typeof message !== 'string' ||
      ![waiting, dual, correcting].every((x) => typeof x === 'boolean')
    )
      throw Error('存档与线路不匹配')
    Object.assign(this, {
      origin,
      next,
      time,
      score,
      phase,
      message,
      dwell,
      accumulator,
      waiting,
      penalty,
      previousScore,
      dual,
      correcting,
      train,
      tour,
    })
  }
  lineSpeed(m: number) {
    return this.limits.reduce((v, [start, k]) => (m >= start ? k : v), 85)
  }
  dual = false
  plans: { m: number; aspect: string }[][] = []
  handle(key: string) {
    const up = key === 'KeyW' || key === 'ArrowUp'
    const n = this.train.notch
    if (!this.dual) this.set(n + (up ? 1 : -1))
    else if (key.startsWith('Arrow')) this.set(Math.min(0, Math.min(n, 0) + (up ? 1 : -1)))
    else if (n >= 0) this.set(Math.max(0, n + (up ? 1 : -1)))
  }
  get target() {
    return this.stops[this.next]
  }
  get remaining() {
    return this.target.m - this.train.distance
  }
  // Use the same simulated approach zones for the timetable and the cab.
  signalPlan(index: number) {
    const start = this.stops[index - 1].m,
      end = this.stops[index].m
    const zones: { m: number; aspect: string }[] = []
    const edges = [start, ...this.limits.map((row) => row[0]).filter((m) => m > start && m < end), end]
    for (let i = 0; i < edges.length - 1; i++) {
      const a = edges[i],
        b = edges[i + 1],
        v = this.lineSpeed(a) / 3.6
      const yellow = end - Math.max(370, (v * v) / 1.45 + 140)
      for (const m of [a, yellow, end - 150]) {
        if (m < a || m >= b) continue
        const aspect = m >= end - 150 ? 'YY' : m >= yellow ? 'Y' : 'G'
        if (zones.at(-1)?.aspect !== aspect) zones.push({ m, aspect })
      }
    }
    zones.push({ m: end, aspect: 'R' })
    return zones
  }
  get signal() {
    if (this.phase === 'emergency' || this.phase === 'done' || this.phase === 'dwell' || this.remaining <= 0)
      return 'R'
    const zones = this.plans[this.next]
    let aspect = zones[0].aspect
    for (const z of zones) if (this.train.distance >= z.m) aspect = z.aspect
    return aspect as 'G' | 'Y' | 'YY' | 'R'
  }
  correcting = false
  correct() {
    if (this.train.v !== 0 || this.remaining >= -stopTolerance || !['emergency', 'run'].includes(this.phase))
      return
    this.phase = 'run'
    this.correcting = true
    this.train.notch = 1
  }
  get limit() {
    if (this.correcting) return 5
    return Math.min(this.lineSpeed(this.train.distance), { G: Infinity, Y: 55, YY: 35, R: 0 }[this.signal])
  }
  set(n: number) {
    if (this.phase === 'emergency' || this.phase === 'done' || this.phase === 'dwell') return
    if (this.correcting && n > 1) n = 1
    this.train.notch = Math.max(-9, Math.min(4, n))
    if (this.waiting && n > 0) {
      this.waiting = false
      this.message = '各站停车'
    }
    if (this.phase === 'ready' && n > 0) {
      this.phase = 'run'
      this.message = '各站停车'
    }
  }
  retry() {
    this.correcting = false
    this.time = this.due[this.next - 1] + (this.next > 1 ? (this.stops[this.next - 1].dwell ?? 8) : 0)
    this.train = new PhysicsEngine()
    this.train.distance = this.stops[this.next - 1].m
    this.waiting = false
    this.phase = 'ready'
    this.score = this.previousScore
    this.penalty = 0
    this.accumulator = 0
    this.message = '区间重试 · W 发车'
  }
  // Follow a service braking curve through upcoming restrictions. Leave time
  // for the pneumatic delay and use the same handle and brake queue as a player.
  private autoDrive() {
    const t = this.train
    if (this.phase === 'done' || this.phase === 'dwell' || this.correcting) return
    if (this.phase === 'emergency' || this.remaining < -stopTolerance) {
      if (t.v === 0) this.correct()
      else this.set(-8)
      return
    }
    if (this.remaining <= 0.85) {
      this.set(-8)
      return
    }
    const approach = (metres: number, kmh: number) => {
      const target = Math.max(0, kmh / 3.6 - 0.35)
      return Math.sqrt(target ** 2 + 1.08 * Math.max(0, metres - t.v * 0.5))
    }
    let goal = Math.min(approach(this.remaining - 0.35, 0), this.limit / 3.6 - 0.35)
    for (const [m, limit] of this.limits)
      if (m > t.distance && m < this.target.m) goal = Math.min(goal, approach(m - t.distance, limit))
    for (const zone of this.plans[this.next]) {
      if (zone.m <= t.distance || zone.aspect === 'R' || zone.aspect === 'G') continue
      goal = Math.min(goal, approach(zone.m - t.distance, zone.aspect === 'Y' ? 55 : 35))
    }
    const error = goal - t.v
    if (error < -0.45) this.set(-8)
    else if (error < -0.12) this.set(-6)
    else if (error < 0) this.set(-4)
    else if (error < 0.28 && t.v > 0) this.set(0)
    else this.set(error > 2 ? 4 : error > 1 ? 3 : 1)
  }
  advance(delta: number, slope: (m: number) => number) {
    this.accumulator += Math.min(0.05, Math.max(0, delta))
    while (this.accumulator >= 0.009999999) {
      this.accumulator -= 0.01
      if (this.tour !== 'manual') this.autoDrive()
      if (this.phase === 'emergency') {
        this.time += 0.01
        if (this.train.v > 0) this.train.step(slope(this.train.distance))
        continue
      }
      if (this.phase === 'dwell') {
        this.time += 0.01
        if ((this.dwell -= 0.01) <= 0) {
          this.next++
          this.waiting = true
          this.phase = 'run'
          this.message = this.stops[this.next - 1].signalOnly ? '会车完成 · W 发车' : '关门完成 · W 发车'
          const position = this.train.distance
          this.train = new PhysicsEngine()
          this.train.distance = position
        }
        continue
      }
      if (this.phase === 'ready') {
        this.train.step(0)
        continue
      }
      if (this.phase !== 'run') continue
      this.time += 0.01
      if (this.waiting) {
        this.train.step(0)
        continue
      }
      const t = this.train
      if (this.correcting && this.remaining >= -1.9) t.notch = -8
      t.step(slope(t.distance), this.correcting ? -1 : 1, this.correcting ? 5 / 3.6 : Infinity)
      // The 10 m boundary applies only when moving away from the stop.
      if (this.correcting ? this.remaining >= 10 : this.remaining <= -10) {
        this.correcting = false
        t.notch = -9
        this.phase = 'emergency'
        this.message = '越过停目 · Enter 重试'
        this.score = Math.max(0, this.score - 50)
        t.brake = 4.5
        continue
      }
      const excess = t.speed - this.limit
      if (excess > 1) this.penalty += 0.01 * Math.min(10, excess * 0.6)
      if (t.v === 0 && Math.abs(this.remaining) <= stopTolerance && t.notch < 0 && t.brake > 0) {
        this.correcting = false
        const error = Math.abs(this.remaining)
        const delay = Math.round(this.time - this.due[this.next])
        const pts = Math.max(
          0,
          Math.round(100 - error * 8 - Math.min(25, Math.abs(delay) * 0.6) - Math.min(50, this.penalty)),
        )
        this.score += pts
        this.previousScore = this.score
        this.penalty = 0
        this.message = '误差 ' + error.toFixed(1) + ' m · ' + (delay > 0 ? '+' : '') + delay + ' s · +' + pts
        this.phase = this.next === this.stops.length - 1 ? 'done' : 'dwell'
        this.dwell = (this.target.dwell ?? 8) + Math.max(0, this.due[this.next] - this.time)
      }
    }
  }
}
