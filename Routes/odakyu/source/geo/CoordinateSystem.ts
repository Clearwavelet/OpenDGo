import project from '../../project.json'
import { createCoordinateSystem } from '../../../../route-sdk/geo/CoordinateSystem'
export const { origin, ecefToLocal, toLocal, toWGS84 } = createCoordinateSystem(project.origin)
export { toECEF, type GeoPoint } from '../../../../route-sdk/geo/CoordinateSystem'
