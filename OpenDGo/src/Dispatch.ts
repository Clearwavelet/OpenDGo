// A simulated train starts one stop ahead. Sample its speed envelope in both
// directions so that a short restriction does not slow down an entire express leg.
export function dispatch(stations: { m: number }[], limits: number[][]) {
  const legs = stations.slice(1).map(({ m: start }, i) => {
    const end = stations[i + 2]?.m ?? start + 600
    const n = Math.ceil((end - start) / 4),
      step = (end - start) / n
    const v = new Float64Array(n + 1),
      seconds = new Float64Array(n + 1)
    for (let j = 1; j < n; j++) {
      const cap = limits.reduce((v, [m, k]) => (m <= start + j * step ? k : v), 45)
      v[j] = Math.min(cap / 3.6, Math.sqrt(v[j - 1] ** 2 + 1.7 * step))
    }
    for (let j = n - 1; j > 0; j--) v[j] = Math.min(v[j], Math.sqrt(v[j + 1] ** 2 + 1.7 * step))
    for (let j = 1; j <= n; j++) seconds[j] = seconds[j - 1] + (2 * step) / (v[j] + v[j - 1])
    return { start, step, seconds, n }
  })
  return (origin: number, elapsed: number) => {
    let t = elapsed - Math.min(55, ((stations.find((s) => s.m > origin)?.m ?? origin) - origin) / 18)
    for (const { start, step, seconds, n } of legs) {
      if (start <= origin) continue
      if (t <= 0) return start
      if (t < seconds[n]) {
        let lo = 0,
          hi = n
        while (hi - lo > 1) {
          const mid = (lo + hi) >> 1
          if (seconds[mid] <= t) lo = mid
          else hi = mid
        }
        return start + step * (lo + (t - seconds[lo]) / (seconds[hi] - seconds[lo]))
      }
      t -= seconds[n] + 8
    }
    return Infinity
  }
}
