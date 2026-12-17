import * as T from 'three'

// Vertical tangent intersections in engineering metres. Round each grade break
// with a symmetric parabola, preserving the slopes on both adjoining tangents.
export function profile(points: number[][], halfSpan = 65) {
  const grade = points.slice(1).map(([m, y], i) => {
    if (m <= points[i][0]) throw Error('Profile chainages must increase')
    return (y - points[i][1]) / (m - points[i][0])
  })
  return (s: number) => {
    let y = points[0][1] + (s - points[0][0]) * grade[0]
    for (let i = 1; i < grade.length; i++) {
      const x = points[i][0],
        d = s - x
      const r = Math.min(halfSpan, (x - points[i - 1][0]) / 2, (points[i + 1][0] - x) / 2)
      if (d <= -r) break
      y += (grade[i] - grade[i - 1]) * (d >= r ? d : (d + r) ** 2 / (4 * r))
    }
    return y
  }
}

export function extend(prefix: T.Vector3[], survey: number[][], grades: number[][], step = 2) {
  const prev = new T.CatmullRomCurve3(prefix)
  prev.arcLengthDivisions = 16000
  const start = prev.getLength(),
    last = prefix[prefix.length - 1]
  const initial = last
    .clone()
    .sub(prefix[prefix.length - 2])
    .normalize()
  const height = profile([[start, last.y], ...grades])
  const points = prefix.slice()
  const indices = [prefix.length - 1],
    marks = [start]
  // Smooth horizontal survey noise only; elevation follows the vertical profile.
  for (let i = Math.ceil((start + 3) / step); i < survey.length; i += 2) {
    const end = survey.length - 1
    if (end - i === 1) i = end
    const m = i * step
    const p = new T.Vector3()
    let weight = 0
    // Centred Gaussian kernel. Shrink symmetrically near the survey endpoint.
    const radius = Math.min(38, i, end - i)
    for (let j = -radius; j <= radius; j++) {
      const k = i + j
      if (k < 0 || k > end) continue
      const [x, z] = survey[k],
        w = Math.exp(-0.5 * (j / 15) ** 2)
      p.x += x * w
      p.z += z * w
      weight += w
    }
    p.divideScalar(weight).y = height(m)
    if (i === end) {
      p.x = survey[i][0]
      p.z = survey[i][1]
    }
    const blend = T.MathUtils.smoothstep(m - start, 0, 70)
    points.push(
      last
        .clone()
        .addScaledVector(initial, m - start)
        .lerp(p, blend),
    )
    indices.push(points.length - 1)
    marks.push(m)
  }
  const curve = new T.CatmullRomCurve3(points)
  curve.arcLengthDivisions = 16000
  const lengths = curve.getLengths()
  const distances = indices.map((i) => {
    const t = (i * curve.arcLengthDivisions) / (points.length - 1),
      k = Math.floor(t)
    return T.MathUtils.lerp(lengths[k], lengths[Math.min(k + 1, lengths.length - 1)], t - k)
  })
  function distance(m: number) {
    if (m <= start) return m
    const k = marks.findIndex((x) => x >= m)
    return k < 0
      ? curve.getLength()
      : T.MathUtils.mapLinear(m, marks[k - 1], marks[k], distances[k - 1], distances[k])
  }
  return { curve, start, distance }
}
