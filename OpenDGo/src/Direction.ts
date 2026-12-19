import * as T from 'three'
import type { Frame } from './Route'

type Stop = { m: number; reverseM?:number; due?: number; dwell?: number }
export function returnService<S extends Stop>(source: S[], limits: number[][]) {
  const last = source.at(-1)!
  const end = last.m
  const stations = source
    .slice()
    .reverse()
    .map((s, i) => ({
      ...s,
      m: end - (s.reverseM??s.m),
      // A departure in the outward schedule becomes an arrival on return.
      due: i === 0 ? 0 : last.due != null && s.due != null ? last.due - s.due - (s.dwell ?? 0) : undefined,
    }))
  // A speed applies to an interval, not to its starting marker.
  const reversed = limits
    .filter(([m]) => m < end)
    .map(([, v], i) => [end - Math.min(end, limits[i + 1]?.[0] ?? end), v])
    .reverse()
  return { stations, limits: reversed }
}

export function returnFrame(base: Frame, end: number, offset?: (m: number) => number[]): Frame {
  function position(s: number) {
    const m = T.MathUtils.clamp(end - s, 0, end)
    const [x, y] = offset?.(m) ?? [0, 0]
    return base(m).at(x, y)
  }
  return (d) => {
    const s = T.MathUtils.clamp(d, 0, end)
    const center = position(s)
    const forward = position(s + 1)
      .sub(position(s - 1))
      .normalize()
    const right = forward.clone().cross(T.Object3D.DEFAULT_UP).normalize()
    const at = (x: number, y: number) =>
      center.clone().addScaledVector(right, x).addScaledVector(T.Object3D.DEFAULT_UP, y)
    return { center, forward, right, at }
  }
}
