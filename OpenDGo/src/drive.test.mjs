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
