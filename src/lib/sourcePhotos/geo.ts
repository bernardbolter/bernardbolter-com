function toRad(degrees: number): number {
  return (degrees * Math.PI) / 180
}

function toDeg(radians: number): number {
  return (radians * 180) / Math.PI
}

/**
 * Initial bearing in degrees from viewpoint → object, normalised to [0, 360).
 * 0 is north, 90 is east.
 */
export function bearingDegrees(
  viewpointLat: number,
  viewpointLng: number,
  objectLat: number,
  objectLng: number,
): number {
  const φ1 = toRad(viewpointLat)
  const φ2 = toRad(objectLat)
  const Δλ = toRad(objectLng - viewpointLng)
  const y = Math.sin(Δλ) * Math.cos(φ2)
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ)
  const θ = toDeg(Math.atan2(y, x))
  return (θ + 360) % 360
}

const COMPASS_WORDS = [
  'north',
  'northeast',
  'east',
  'southeast',
  'south',
  'southwest',
  'west',
  'northwest',
] as const

/** Eight-point compass word for a bearing in degrees. 190° is south. */
export function compassWord(bearing: number): (typeof COMPASS_WORDS)[number] {
  const normalized = ((bearing % 360) + 360) % 360
  const index = Math.round(normalized / 45) % 8
  return COMPASS_WORDS[index]
}

export function formatBearing(bearing: number): string {
  const rounded = Math.round(((bearing % 360) + 360) % 360) % 360
  return `${rounded}° · ${compassWord(bearing)}`
}

export function isFiniteCoord(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

type Position = [number, number] | number[]

function isPosition(value: unknown): value is Position {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    typeof value[0] === 'number' &&
    typeof value[1] === 'number' &&
    Number.isFinite(value[0]) &&
    Number.isFinite(value[1])
  )
}

function isLinearRing(value: unknown): value is Position[] {
  if (!Array.isArray(value) || value.length < 4) return false
  if (!value.every(isPosition)) return false
  const first = value[0]
  const last = value[value.length - 1]
  return first[0] === last[0] && first[1] === last[1]
}

function isPolygonCoordinates(value: unknown): value is Position[][] {
  return Array.isArray(value) && value.length >= 1 && value.every(isLinearRing)
}

function isMultiPolygonCoordinates(value: unknown): value is Position[][][] {
  return Array.isArray(value) && value.length >= 1 && value.every(isPolygonCoordinates)
}

export type GeoJsonPolygon = {
  type: 'Polygon'
  coordinates: Position[][]
}

export type GeoJsonMultiPolygon = {
  type: 'MultiPolygon'
  coordinates: Position[][][]
}

export type GeoJsonBoundary = GeoJsonPolygon | GeoJsonMultiPolygon

export function parseGeoJsonBoundary(value: unknown): GeoJsonBoundary | null {
  if (!value || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  if (record.type === 'Polygon' && isPolygonCoordinates(record.coordinates)) {
    return { type: 'Polygon', coordinates: record.coordinates }
  }
  if (record.type === 'MultiPolygon' && isMultiPolygonCoordinates(record.coordinates)) {
    return { type: 'MultiPolygon', coordinates: record.coordinates }
  }
  return null
}

export function validateGeoJsonBoundary(value: unknown): true | string {
  if (value == null) return true
  if (parseGeoJsonBoundary(value)) return true
  return 'boundary must be a GeoJSON Polygon or MultiPolygon with closed rings of [lng, lat] positions.'
}

/** Ray-cast point-in-ring. GeoJSON positions are [lng, lat]. */
function pointInRing(lng: number, lat: number, ring: Position[]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0]
    const yi = ring[i][1]
    const xj = ring[j][0]
    const yj = ring[j][1]
    const intersect = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi
    if (intersect) inside = !inside
  }
  return inside
}

function pointInPolygonCoords(lng: number, lat: number, rings: Position[][]): boolean {
  if (rings.length === 0) return false
  if (!pointInRing(lng, lat, rings[0])) return false
  for (let i = 1; i < rings.length; i++) {
    if (pointInRing(lng, lat, rings[i])) return false
  }
  return true
}

export function pointInBoundary(lat: number, lng: number, boundary: unknown): boolean {
  const parsed = parseGeoJsonBoundary(boundary)
  if (!parsed) return false
  if (parsed.type === 'Polygon') {
    return pointInPolygonCoords(lng, lat, parsed.coordinates)
  }
  return parsed.coordinates.some((polygon) => pointInPolygonCoords(lng, lat, polygon))
}

export function findContainingBoundaryId(
  lat: number,
  lng: number,
  candidates: Array<{ id: number; boundary: unknown; city?: string | null }>,
  city?: string | null,
): number | null {
  const pool =
    city && city !== 'other'
      ? candidates.filter((c) => !c.city || c.city === city)
      : candidates
  for (const candidate of pool) {
    if (pointInBoundary(lat, lng, candidate.boundary)) return candidate.id
  }
  return null
}
