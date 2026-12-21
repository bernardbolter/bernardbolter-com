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
  return findSmallestContainingBoundaryId(lat, lng, candidates, city)
}

function ringArea(ring: Position[]): number {
  let area = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    area += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1]
  }
  return Math.abs(area / 2)
}

function polygonArea(rings: Position[][]): number {
  if (rings.length === 0) return 0
  let area = ringArea(rings[0])
  for (let i = 1; i < rings.length; i++) area -= ringArea(rings[i])
  return Math.max(0, area)
}

/** Planar shoelace area in square degrees. Used only to pick the smallest containing polygon. */
export function boundaryArea(boundary: unknown): number {
  const parsed = parseGeoJsonBoundary(boundary)
  if (!parsed) return Number.POSITIVE_INFINITY
  if (parsed.type === 'Polygon') return polygonArea(parsed.coordinates)
  return parsed.coordinates.reduce((sum, polygon) => sum + polygonArea(polygon), 0)
}

export function boundaryCentroid(boundary: unknown): { lat: number; lng: number } | null {
  const parsed = parseGeoJsonBoundary(boundary)
  if (!parsed) return null
  const rings: Position[][] =
    parsed.type === 'Polygon' ? [parsed.coordinates[0]] : parsed.coordinates.map((polygon) => polygon[0])
  let twiceArea = 0
  let cx = 0
  let cy = 0
  for (const ring of rings) {
    if (!ring || ring.length < 4) continue
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const cross = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1]
      twiceArea += cross
      cx += (ring[j][0] + ring[i][0]) * cross
      cy += (ring[j][1] + ring[i][1]) * cross
    }
  }
  if (twiceArea === 0) {
    const first = rings[0]?.[0]
    return first ? { lng: first[0], lat: first[1] } : null
  }
  return { lng: cx / (3 * twiceArea), lat: cy / (3 * twiceArea) }
}

const LEVEL_RANK: Record<string, number> = {
  neighbourhood: 0,
  district: 1,
  city: 2,
}

/**
 * Smallest containing boundary. Level neighbourhood is preferred over district over city
 * when areas tie or when a neighbourhood match exists.
 */
export function findSmallestContainingBoundaryId(
  lat: number,
  lng: number,
  candidates: Array<{
    id: number
    boundary: unknown
    city?: string | null
    level?: string | null
  }>,
  city?: string | null,
): number | null {
  const pool =
    city && city !== 'other'
      ? candidates.filter((c) => !c.city || c.city === city)
      : candidates
  const matches = pool.filter((candidate) => pointInBoundary(lat, lng, candidate.boundary))
  if (matches.length === 0) return null
  matches.sort((a, b) => {
    const levelA = LEVEL_RANK[a.level ?? 'neighbourhood'] ?? 0
    const levelB = LEVEL_RANK[b.level ?? 'neighbourhood'] ?? 0
    if (levelA !== levelB) return levelA - levelB
    return boundaryArea(a.boundary) - boundaryArea(b.boundary)
  })
  return matches[0]?.id ?? null
}

function ringsOf(boundary: unknown): Position[][] {
  const parsed = parseGeoJsonBoundary(boundary)
  if (!parsed) return []
  if (parsed.type === 'Polygon') return parsed.coordinates
  return parsed.coordinates.flat()
}

function segmentsIntersect(
  a1: Position,
  a2: Position,
  b1: Position,
  b2: Position,
): boolean {
  const orient = (p: Position, q: Position, r: Position) =>
    (q[1] - p[1]) * (r[0] - q[0]) - (q[0] - p[0]) * (r[1] - q[1])
  const onSeg = (p: Position, q: Position, r: Position) =>
    Math.min(p[0], r[0]) <= q[0] &&
    q[0] <= Math.max(p[0], r[0]) &&
    Math.min(p[1], r[1]) <= q[1] &&
    q[1] <= Math.max(p[1], r[1])
  const o1 = orient(a1, a2, b1)
  const o2 = orient(a1, a2, b2)
  const o3 = orient(b1, b2, a1)
  const o4 = orient(b1, b2, a2)
  if (o1 === 0 && onSeg(a1, b1, a2)) return true
  if (o2 === 0 && onSeg(a1, b2, a2)) return true
  if (o3 === 0 && onSeg(b1, a1, b2)) return true
  if (o4 === 0 && onSeg(b1, a2, b2)) return true
  return o1 > 0 !== o2 > 0 && o3 > 0 !== o4 > 0
}

function boundariesTouchOrOverlap(a: unknown, b: unknown): boolean {
  const ringsA = ringsOf(a)
  const ringsB = ringsOf(b)
  if (ringsA.length === 0 || ringsB.length === 0) return false
  for (const ring of ringsA) {
    for (const point of ring) {
      if (pointInBoundary(point[1], point[0], b)) return true
    }
  }
  for (const ring of ringsB) {
    for (const point of ring) {
      if (pointInBoundary(point[1], point[0], a)) return true
    }
  }
  for (const ringA of ringsA) {
    for (let i = 1; i < ringA.length; i++) {
      for (const ringB of ringsB) {
        for (let j = 1; j < ringB.length; j++) {
          if (segmentsIntersect(ringA[i - 1], ringA[i], ringB[j - 1], ringB[j])) return true
        }
      }
    }
  }
  return false
}

export function neighbourIdsForCity(
  items: Array<{ id: number; city?: string | null; boundary: unknown }>,
  city: string,
): Map<number, number[]> {
  const pool = items.filter((item) => item.city === city)
  const result = new Map<number, number[]>()
  for (const item of pool) result.set(item.id, [])
  for (let i = 0; i < pool.length; i++) {
    for (let j = i + 1; j < pool.length; j++) {
      if (!boundariesTouchOrOverlap(pool[i].boundary, pool[j].boundary)) continue
      result.get(pool[i].id)?.push(pool[j].id)
      result.get(pool[j].id)?.push(pool[i].id)
    }
  }
  return result
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRadLocal = (degrees: number) => (degrees * Math.PI) / 180
  const dLat = toRadLocal(lat2 - lat1)
  const dLng = toRadLocal(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadLocal(lat1)) * Math.cos(toRadLocal(lat2)) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}
