import { Matrix4, Vector3, MathUtils } from 'three'

export type GeoPoint = { lat: number; lon: number; alt: number }
const a = 6378137,
  f = 1 / 298.257223563,
  e2 = f * (2 - f)
const rad = MathUtils.degToRad

export function toECEF({ lat, lon, alt }: GeoPoint) {
  const p = rad(lat),
    l = rad(lon),
    n = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2)
  return new Vector3(
    (n + alt) * Math.cos(p) * Math.cos(l),
    (n + alt) * Math.cos(p) * Math.sin(l),
    (n * (1 - e2) + alt) * Math.sin(p),
  )
}

// Rows are east, up and south. Translation stays in JS double precision.
export function createCoordinateSystem(origin: GeoPoint) {
  const p = rad(origin.lat),
    l = rad(origin.lon)
  const s = Math.sin(p),
    c = Math.cos(p),
    u = Math.sin(l),
    v = Math.cos(l)
  const center = toECEF(origin)
  const ecefToLocal = new Matrix4()
    .set(-u, v, 0, 0, c * v, c * u, s, 0, s * v, s * u, -c, 0, 0, 0, 0, 1)
    .multiply(new Matrix4().makeTranslation(center.clone().negate()))

  function toLocal(point: GeoPoint) {
    return toECEF(point).applyMatrix4(ecefToLocal)
  }

  function toWGS84(local: Vector3): GeoPoint {
    const { x, y, z } = local.clone().applyMatrix4(ecefToLocal.clone().invert())
    const r = Math.hypot(x, y)
    let lat = Math.atan2(z, r * (1 - e2))
    for (let i = 0; i < 6; i++) {
      const n = a / Math.sqrt(1 - e2 * Math.sin(lat) ** 2)
      lat = Math.atan2(z + e2 * n * Math.sin(lat), r)
    }
    return {
      lat: MathUtils.radToDeg(lat),
      lon: MathUtils.radToDeg(Math.atan2(y, x)),
      alt: r / Math.cos(lat) - a / Math.sqrt(1 - e2 * Math.sin(lat) ** 2),
    }
  }

  return { origin, ecefToLocal, toLocal, toWGS84 }
}
