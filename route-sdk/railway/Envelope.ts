import * as T from 'three'
type Plan = {
  start: number
  river: number[][]
  layout: number[][]
  merges?: number[][]
  covered: number[][]
  cuttings: number[][]
  stations: { m: number; island: boolean; fixedLayout?: boolean; hall?: boolean }[]
}
export function trackLanes(c: Plan) {
  // Layout rows hold three offsets and the vertical separation of the two inner tracks.
  function lanes(s: number) {
    const k = c.layout.findIndex((r) => r[0] >= s)
    const b = c.layout[k < 0 ? c.layout.length - 1 : k],
      a = k > 0 ? c.layout[k - 1] : b
    const t = a === b ? 1 : T.MathUtils.smoothstep(s, a[0], b[0])
    let [outer, x1, x2, h] = b.slice(1).map((v, i) => T.MathUtils.lerp(a[i + 1], v, t))
    const station = c.stations.find((r) => r.island && !r.fixedLayout && Math.abs(s - r.m) < 260)
    if (station && outer < 15 && h === 0) {
      const f = 1 - T.MathUtils.smoothstep(Math.abs(s - station.m), 110, 260)
      x1 += 4.2 * f
      x2 += 4.2 * f
      outer += 8.4 * f
    }
    // A local and express alignment share a common track between two turnouts.
    for (const [a, b, c1, d] of c.merges ?? []) {
      const f = T.MathUtils.smoothstep(s, a, b) * (1 - T.MathUtils.smoothstep(s, c1, d))
      x1 *= 1 - f
      x2 -= 4.25 * f
      outer -= 4.25 * f
    }
    return [
      [0, 0],
      [x1, h],
      [x2, h],
      [outer, 0],
    ]
  }

  return lanes
}
export function clearance(plan: Plan) {
  const lanes = trackLanes(plan)
  return (m: number) => {
    const outer = lanes(m)[3][0]
    const station = plan.stations.find((r) => Math.abs(m - r.m) <= 102)
    const edge = station && !station.island ? 8.25 : 3.65
    const covered = plan.covered.some(([a, b]) => m >= a && m <= b)
    const cut = plan.cuttings.some(([a, b]) => m >= a && m <= b)
    // Include projecting balconies, catenary, retaining walls and deck supports.
    const extent = station?.hall ? 10 : edge + 1.3
    const water = plan.river.some(([a, b]) => m >= a && m <= b)
    const pitch = water ? 40 : 25
    const offset = m - plan.start - 1.25
    const pier = Math.abs(offset - Math.round(offset / pitch) * pitch) < (water ? 2.6 : 1.9)
    return [
      -extent,
      outer + extent,
      covered || cut || pier ? -25 : -2,
      station?.hall ? 15 : covered ? 8.6 : 10,
    ]
  }
}
