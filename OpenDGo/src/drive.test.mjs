import { dispatch } from './Dispatch.ts'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PhysicsEngine, Service } from './PhysicsEngine.ts'
const route = JSON.parse(readFileSync('Routes/odakyu/package/route.json'))
const t = new PhysicsEngine()
t.v = 20
t.notch = -8
for (let i = 0; i < 35; i++) t.step(0)
assert.equal(t.brake, 0)
t.step(0)
assert.ok(Math.abs(t.brake - 3.8) < 1e-8)
t.notch = -9
t.step(0)
assert.equal(t.brake, 4.5)
const game = new Service(route.stations, route.limits)
game.dual = true
game.handle('ArrowDown')
game.handle('KeyW')
assert.equal(game.train.notch, -1)
game.handle('ArrowUp')
game.handle('KeyW')
assert.equal(game.train.notch, 1)
game.train.distance = game.target.m + 10
game.train.v = 10
game.advance(0.05, () => 0)
assert.equal(game.phase, 'emergency')
assert.ok(game.train.v > 9)
while (game.train.v > 0) game.advance(0.05, () => 0)
game.correct()
for (let i = 0; i < 2000 && game.phase === 'run'; i++) game.advance(0.05, () => 0)
assert.equal(game.phase, 'dwell')
assert.ok(Math.abs(game.remaining) <= 5)
for (const delta of [-5, 5, 6, 9.99, -10]) {
  const g = new Service(route.stations, route.limits)
  g.phase = 'run'
  g.train.distance = g.target.m + delta
  g.set(-8)
  for (let i = 0; i < 10; i++) g.advance(0.05, () => 0)
  assert.equal(g.phase, Math.abs(delta) <= 5 ? 'dwell' : 'run')
}
game.retry()
assert.equal(game.train.distance, 0)
const seen = new Set()
for (let i = 0; i < 220000 && game.phase !== 'done'; i++) {
  seen.add(game.signal)
  const t = game.train
  const stop = t.v * 0.35 + (t.v * t.v) / (2 * (3.8 / 3.6 + 0.012))
  if (game.remaining <= stop + 0.3) game.set(-8)
  else if (t.speed > game.limit + 1) game.set(-3)
  else if (t.speed < game.limit - 2) game.set(4)
  else game.set(0)
  game.advance(0.05, () => 0)
  assert.notEqual(game.phase, 'emergency')
}
assert.equal(game.phase, 'done')
assert.equal(seen.size, 4)
assert.ok(game.score > 500)
console.log('All stops', game.next, game.score, seen)

// Run a second service over the actual vertical profile, with a simple test driver.
import { CatmullRomCurve3, Vector3 } from 'three'
const curve = new CatmullRomCurve3(
  JSON.parse(readFileSync('Routes/odakyu/package/' + route.alignment)).map((p) => new Vector3(...p)),
)
curve.arcLengthDivisions = 16000
const length = curve.getLength()
const grades = Array.from(
  { length: Math.ceil(length) + 1 },
  (_, i) => curve.getTangentAt(Math.min(1, i / length)).y,
)
const trip = new Service(route.stations, route.limits)
for (let i = 0; i < 80000 && trip.phase !== 'done'; i++) {
  const t = trip.train
  const goal = Math.min(trip.limit / 3.6, Math.sqrt(Math.max(0, trip.remaining) * 1.04))
  if (trip.remaining < 1.2) trip.set(-8)
  else if (t.v > goal + 0.15) trip.set(-6)
  else if (t.v < goal - 0.25) trip.set(t.v < goal - 2 ? 4 : 1)
  else trip.set(0)
  trip.advance(0.05, (m) => grades[Math.min(grades.length - 1, Math.round(m))])
  assert.notEqual(trip.phase, 'emergency', 'overshoot ' + trip.target.name)
}
assert.equal(trip.phase, 'done')
console.log('Spline journey', trip.target.name, trip.score)

// Starting midway skips scoring earlier stations. A saved brake command must
// take effect at exactly the same tick after a cookie round trip.
const mid = new Service(route.stations, route.limits)
assert.throws(() => mid.startAt(route.stations.length - 1))
mid.startAt(10)
assert.equal(mid.next, 11)
assert.equal(mid.train.distance, route.stations[10].m)
assert.equal(mid.time, mid.due[10] + 8)
assert.equal(mid.score, 0)
mid.set(4)
for (let i = 0; i < 80; i++) mid.advance(0.05, () => 0.002)
mid.set(-5)
mid.advance(0.043, () => 0)
const restored = new Service(route.stations, route.limits)
const cookie = encodeURIComponent(JSON.stringify(mid.snapshot()))
assert.ok(cookie.length < 3800)
restored.restore(JSON.parse(decodeURIComponent(cookie)))
for (let i = 0; i < 12; i++) {
  for (const service of [mid, restored]) service.advance(0.05, () => -0.003)
  assert.deepEqual(restored.snapshot(), mid.snapshot())
}
assert.throws(() => restored.restore({ ...mid.snapshot(), next: 999 }))
assert.deepEqual(restored.snapshot(), mid.snapshot())
console.log('Mid-route start and cookie round trip OK')

// Full trip on the single-track package, including a non-passenger crossing stop.
const coast = JSON.parse(readFileSync('Routes/enoden/package/route.json'))
const line = new CatmullRomCurve3(
  JSON.parse(readFileSync('Routes/enoden/package/alignment.json')).map((v) => new Vector3(...v)),
)
line.arcLengthDivisions = 16000
const run = new Service(coast.stations, coast.limits)
const slopes = Array.from(
  { length: Math.ceil(line.getLength()) + 1 },
  (_, i) => line.getTangentAt(Math.min(i / line.getLength(), 1)).y,
)
const visited = new Set([0])
assert.equal(run.stops.filter((s) => !s.signalOnly).length, 15)
assert.equal(run.stops.filter((s) => s.signalOnly).length, 1)
for (let i = 0; i < 90000 && run.phase !== 'done'; i++) {
  const t = run.train
  const goal = Math.min(run.limit / 3.6, Math.sqrt(Math.max(0, run.remaining) * 1.04))
  if (run.remaining < 1.2) run.set(-8)
  else if (t.v > goal + 0.15) run.set(-6)
  else if (t.v < goal - 0.25) run.set(t.v < goal - 2 ? 4 : 1)
  else run.set(0)
  run.advance(0.05, (m) => slopes[Math.round(m)])
  if (run.phase === 'dwell' || run.phase === 'done') {
    assert(Math.abs(run.remaining) <= 5)
    visited.add(run.next)
  }
  assert.notEqual(run.phase, 'emergency', run.target.name)
}
console.log(
  'Enoden',
  run.phase,
  run.target.name,
  visited.size,
  'stops',
  Math.round(run.time),
  'seconds, peak grade',
  1000 * Math.max(...slopes.map(Math.abs)),
)
assert.equal(run.phase, 'done')
assert.equal(visited.size, 16)
for (const [i, s] of coast.stations.slice(0, -1).entries()) {
  if (s.signalOnly) continue
  run.startAt(i)
  assert.equal(run.time, s.due + s.dwell)
  assert.equal(run.train.distance, s.m)
}
const plan = JSON.parse(readFileSync('Routes/enoden/package/corridor.json'))
assert.equal(plan.branches.filter((x) => x[3] === 'loop').length, 5)
assert.equal(Object.keys(plan.platforms).length, 15)
for (const s of coast.stations.filter((s) => !s.signalOnly)) assert(plan.platforms[s.code])
assert(Math.max(...slopes.map(Math.abs)) < 0.035)
const times = JSON.parse(readFileSync('Routes/enoden/package/pov.json'))
assert(times.every((m, i) => !i || m >= times[i - 1]))
assert.equal(times.at(-1), run.stops.at(-1).m)
// The coastal passing siding must clear the highway on the left.
const loop = coast.stations.find((s) => s.signalOnly)
assert(plan.branches.some(([a, b, x, type]) => a < loop.m && loop.m < b && x > 0 && type === 'loop'))
assert(plan.crossings.some((m) => Math.abs(m - times[(1015 - coast.pov.start) * coast.pov.fps]) < 8))
for (const key of Object.keys(plan.streetDetails.frontages)) assert(plan.homes[Number(key)])
for (const [m] of plan.streetDetails.cars) assert(plan.spans.street_running.some(([a, b]) => a < m && m < b))

// Tour mode must drive the real train through every dwell, including passing loops.
for (const [data, profile] of [
  [route, grades],
  [coast, slopes],
]) {
  const tour = new Service(data.stations, data.limits)
  tour.tour = 'left'
  tour.startAt(0)
  let worst = 0,
    overspeed = 0
  const stops = new Set()
  for (let tick = 0; tick < 100000 && tour.phase !== 'done'; tick++) {
    tour.advance(0.05, (m) => profile[Math.round(m)] ?? 0)
    if (tour.phase === 'dwell' || tour.phase === 'done') {
      stops.add(tour.next)
      worst = Math.max(worst, Math.abs(tour.remaining))
    } else overspeed = Math.max(overspeed, tour.train.speed - tour.limit)
    assert.notEqual(tour.phase, 'emergency')
  }
  console.log(
    data.id,
    tour.phase,
    tour.target.name,
    stops.size,
    'tour stops, max error',
    worst,
    'peak excess',
    overspeed,
  )
  assert.equal(tour.phase, 'done')
  assert.equal(stops.size, data.stations.length - 1)
  assert(worst <= 5)
  assert(overspeed <= 1)
  const resume = new Service(data.stations, data.limits)
  resume.restore(tour.snapshot())
  assert.equal(resume.tour, 'left')
}

import { gate, reverseMarker } from '../../route-sdk/railway/Crossing.ts'
import { Scene } from 'three'
{
  const { branches } = JSON.parse(readFileSync('Routes/enoden/package/corridor.json'))
  for (const [a, b, x, kind] of branches) {
    if (kind !== 'loop') continue
    const stop = coast.stations.find((s) => s.m > a && s.m < b)
    stop.reverseM = reverseMarker(a, b, stop.m, 50.4)
    assert.ok(stop.reverseM > a + 31 && stop.reverseM + 50.4 < b - 31)
  }
  for (const sign of [1, -1]) {
    const scene = new Scene()
    const update = gate(scene, (m, x, y) => new Vector3(x, y, m), 500, sign, 3, 3, 1)
    const op = { sign, time: 0, lead: Infinity, size: 50 }
    const arm = scene.children[0].children[0]
    update(500 - 100 * sign, op)
    assert.equal(Math.abs(arm.rotation.x), 0)
    update(500 + 50 * sign, op)
    assert.equal(Math.abs(arm.rotation.x), 0)
    update(500 + 110 * sign, op)
    assert.ok(arm.rotation.x < -1.4)
    update(500 + 110 * sign, op, 500)
    assert.equal(Math.abs(arm.rotation.x), 0)
  }
}
import { returnService, returnFrame } from './Direction.ts'
for (const [data, path] of [
  [route, curve],
  [coast, line],
]) {
  const end = data.stations.at(-1).m
  const { stations, limits } = returnService(data.stations, data.limits)
  assert.equal(stations[0].m, 0)
  assert.equal(stations.at(-1).name, data.stations[0].name)
  const inbound = new Service(stations, limits)
  const outbound = new Service(data.stations, data.limits)
  for (let m = 0.35; m < end; m += 7) assert.equal(inbound.lineSpeed(m), outbound.lineSpeed(end - m))
  const base = (m) => {
    const u = m / path.getLength(),
      center = path.getPointAt(u),
      forward = path.getTangentAt(u)
    const right = forward
      .clone()
      .cross(new Vector3(0, 1, 0))
      .normalize()
    return {
      center,
      forward,
      right,
      at: (x, y) =>
        center
          .clone()
          .addScaledVector(right, x)
          .add(new Vector3(0, y, 0)),
    }
  }
  const frame = returnFrame(base, end)
  assert(frame(10).forward.dot(base(end - 10).forward) < -0.99)
  assert(frame(20).right.dot(base(end - 20).right) < -0.99)
  const profile = Array.from({ length: Math.ceil(end) + 1 }, (_, i) => frame(i).forward.y)
  inbound.tour = 'cab'
  inbound.startAt(0)
  const seen = new Set()
  for (let t = 0; t < 100000 && inbound.phase !== 'done'; t++) {
    inbound.advance(0.05, (m) => profile[Math.round(m)] ?? 0)
    assert.notEqual(inbound.phase, 'emergency', inbound.target.name)
    if (['dwell', 'done'].includes(inbound.phase)) {
      seen.add(inbound.next)
      assert(Math.abs(inbound.remaining) <= 5)
    }
  }
  assert.equal(inbound.phase, 'done')
  assert.equal(seen.size, stations.length - 1)
  console.log(data.id, 'return completed', inbound.target.name)
}

import { schedule } from './Schedule.ts'
for (const code of ['OH 01', 'EN15']) {
  const stops = [
    { name: 'A', code, m: 0 },
    { name: 'B', code: 'X', m: 1800 },
  ]
  const g = new Service(stops, [
    [0, 70],
    [600, 30],
  ])
  g.set(4)
  g.train.v = 72 / 3.6
  g.advance(0.05, () => 0)
  assert.ok(g.ats && g.train.notch === 0 && g.deductions === 12)
  const copy = new Service(stops, g.limits)
  copy.restore(g.snapshot())
  copy.set(4)
  assert.ok(copy.ats && copy.train.notch === 0)
  for (let i = 0; i < 25; i++) copy.advance(0.05, () => 0)
  assert.ok(copy.train.speed < 70 && copy.deductions === 12)
  g.retry()
  g.set(4)
  g.train.v = 65 / 3.6
  g.train.distance = 560
  g.advance(0.05, () => 0)
  assert.ok(g.ats)
}
for (const way of [route, returnService(route.stations, route.limits)]) {
  for (const kind of ['express', 'local']) {
    const calls = schedule(way.stations, kind)
    assert.equal(calls.length, kind === 'express' ? 7 : 19)
    const run = new Service(calls, way.limits)
    run.lead = dispatch(calls, way.limits)
    run.tour = 'cab'
    for (let i = 0; i < 50000 && run.phase !== 'done'; i++) {
      run.advance(0.05, (m) =>
        way === route ? (grades[Math.round(m)] ?? 0) : -(grades[Math.round(calls.at(-1).m - m)] ?? 0),
      )
      assert.notEqual(run.phase, 'emergency')
      assert.ok(run.clearance > 0 && run.leader - run.train.distance > 160)
    }
    assert.equal(run.phase, 'done')
    console.log(kind, run.target.name, run.score, run.rating)
  }
}

{
  const g = new Service(route.stations, route.limits)
  g.lead = (_, seconds) => (seconds < 110 ? 650 : Infinity)
  g.tour = 'cab'
  g.startAt(0)
  let held = false
  for (let i = 0; i < 4000 && g.phase !== 'dwell'; i++) {
    g.advance(0.05, () => 0)
    assert.ok(g.clearance > 0)
    if (g.signal === 'R' && g.train.v === 0 && g.clearance <= 18.2) held = true
  }
  assert.ok(held)
  assert.equal(g.phase, 'dwell')
}
