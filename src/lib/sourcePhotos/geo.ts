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
  candidates: Array<{ id: number; boundary: unknown; city?: string | number | null }>,
  city?: string | number | null,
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
function cityFilterKey(value: unknown): string | null {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  if (typeof value === 'string' && value.trim()) return value
  if (value && typeof value === 'object') {
    const id = (value as { id?: unknown }).id
    if (typeof id === 'number' && Number.isFinite(id)) return String(id)
    const slug = (value as { slug?: unknown }).slug
    if (typeof slug === 'string' && slug.trim()) return slug
  }
  return null
}

export function findSmallestContainingBoundaryId(
  lat: number,
  lng: number,
  candidates: Array<{
    id: number
    boundary: unknown
    city?: string | number | null
    level?: string | null
  }>,
  city?: string | number | null,
): number | null {
  const cityKey = cityFilterKey(city)
  const pool =
    cityKey && cityKey !== 'other'
      ? candidates.filter((c) => {
          const key = cityFilterKey(c.city)
          return !key || key === cityKey
        })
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

/** ~50 m at Berlin latitude, used as bbox pad and near-touch buffer. */
export const NEIGHBOUR_NEAR_DEG = 0.0005
/** Douglas-Peucker tolerance for neighbour tests only. Original geometry is never stored simplified. */
export const NEIGHBOUR_SIMPLIFY_TOLERANCE_DEG = 0.0001

export type NeighbourCandidate = {
  id: number
  city?: string | number | null
  level?: string | null
  boundary: unknown
}

type BBox = { minLng: number; minLat: number; maxLng: number; maxLat: number }

function neighbourLevel(level: string | null | undefined): 'neighbourhood' | 'district' | 'city' {
  if (level === 'district' || level === 'city') return level
  return 'neighbourhood'
}

function boundaryBBox(boundary: unknown): BBox | null {
  const rings = ringsOf(boundary)
  if (rings.length === 0) return null
  let minLng = Number.POSITIVE_INFINITY
  let minLat = Number.POSITIVE_INFINITY
  let maxLng = Number.NEGATIVE_INFINITY
  let maxLat = Number.NEGATIVE_INFINITY
  for (const ring of rings) {
    for (const point of ring) {
      if (point[0] < minLng) minLng = point[0]
      if (point[1] < minLat) minLat = point[1]
      if (point[0] > maxLng) maxLng = point[0]
      if (point[1] > maxLat) maxLat = point[1]
    }
  }
  if (!Number.isFinite(minLng) || !Number.isFinite(minLat)) return null
  return { minLng, minLat, maxLng, maxLat }
}

function boxesNear(a: BBox, b: BBox, pad: number): boolean {
  return !(
    a.maxLng + pad < b.minLng ||
    b.maxLng + pad < a.minLng ||
    a.maxLat + pad < b.minLat ||
    b.maxLat + pad < a.minLat
  )
}

function pointToSegmentDistance(point: Position, start: Position, end: Position): number {
  const dx = end[0] - start[0]
  const dy = end[1] - start[1]
  if (dx === 0 && dy === 0) return Math.hypot(point[0] - start[0], point[1] - start[1])
  const t = Math.max(
    0,
    Math.min(1, ((point[0] - start[0]) * dx + (point[1] - start[1]) * dy) / (dx * dx + dy * dy)),
  )
  return Math.hypot(point[0] - (start[0] + t * dx), point[1] - (start[1] + t * dy))
}

function douglasPeucker(points: Position[], tolerance: number): Position[] {
  if (points.length <= 2) return points.slice()
  let maxDist = 0
  let index = 0
  const last = points.length - 1
  for (let i = 1; i < last; i++) {
    const dist = pointToSegmentDistance(points[i], points[0], points[last])
    if (dist > maxDist) {
      maxDist = dist
      index = i
    }
  }
  if (maxDist <= tolerance) return [points[0], points[last]]
  const left = douglasPeucker(points.slice(0, index + 1), tolerance)
  const right = douglasPeucker(points.slice(index), tolerance)
  return left.slice(0, -1).concat(right)
}

function simplifyRing(ring: Position[], tolerance: number): Position[] {
  if (ring.length < 4) return ring
  const closed =
    ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]
  const open = closed ? ring.slice(0, -1) : ring.slice()
  if (open.length < 3) return ring
  const simplified = douglasPeucker(open, tolerance)
  if (simplified.length < 3) return ring
  const out = simplified.concat([[simplified[0][0], simplified[0][1]]])
  return out.length >= 4 ? out : ring
}

/** Simplified copy for neighbour tests. Never write this geometry back. */
export function simplifyBoundaryForNeighbours(
  boundary: unknown,
  tolerance = NEIGHBOUR_SIMPLIFY_TOLERANCE_DEG,
): GeoJsonBoundary | null {
  const parsed = parseGeoJsonBoundary(boundary)
  if (!parsed) return null
  if (parsed.type === 'Polygon') {
    return { type: 'Polygon', coordinates: parsed.coordinates.map((ring) => simplifyRing(ring, tolerance)) }
  }
  return {
    type: 'MultiPolygon',
    coordinates: parsed.coordinates.map((polygon) => polygon.map((ring) => simplifyRing(ring, tolerance))),
  }
}

function minBoundaryDistance(a: unknown, b: unknown): number {
  const ringsA = ringsOf(a)
  const ringsB = ringsOf(b)
  let min = Number.POSITIVE_INFINITY
  for (const ringA of ringsA) {
    for (const point of ringA) {
      for (const ringB of ringsB) {
        for (let j = 1; j < ringB.length; j++) {
          const dist = pointToSegmentDistance(point, ringB[j - 1], ringB[j])
          if (dist < min) min = dist
        }
      }
    }
  }
  for (const ringB of ringsB) {
    for (const point of ringB) {
      for (const ringA of ringsA) {
        for (let i = 1; i < ringA.length; i++) {
          const dist = pointToSegmentDistance(point, ringA[i - 1], ringA[i])
          if (dist < min) min = dist
        }
      }
    }
  }
  return min
}

function neighboursTouch(a: unknown, b: unknown): boolean {
  const boxA = boundaryBBox(a)
  const boxB = boundaryBBox(b)
  if (!boxA || !boxB || !boxesNear(boxA, boxB, NEIGHBOUR_NEAR_DEG)) return false
  const simpleA = simplifyBoundaryForNeighbours(a) ?? a
  const simpleB = simplifyBoundaryForNeighbours(b) ?? b
  if (boundariesTouchOrOverlap(simpleA, simpleB)) return true
  return minBoundaryDistance(simpleA, simpleB) <= NEIGHBOUR_NEAR_DEG
}

export function neighbourIdsForRecord(item: NeighbourCandidate, pool: NeighbourCandidate[]): number[] {
  const level = neighbourLevel(item.level)
  if (level === 'city') return []
  const ids: number[] = []
  for (const other of pool) {
    if (other.id === item.id) continue
    if (cityFilterKey(other.city) !== cityFilterKey(item.city)) continue
    if (neighbourLevel(other.level) !== level) continue
    if (neighboursTouch(item.boundary, other.boundary)) ids.push(other.id)
  }
  return ids
}

export function neighbourIdsForCity(
  items: NeighbourCandidate[],
  city: string | number,
): Map<number, number[]> {
  const started = Date.now()
  const cityKey = cityFilterKey(city)
  const pool = items.filter((item) => cityFilterKey(item.city) === cityKey)
  const result = new Map<number, number[]>()
  for (const item of pool) {
    result.set(item.id, neighbourIdsForRecord(item, pool))
  }
  const elapsedMs = Date.now() - started
  console.log(`[neighbours] ${city}: ${pool.length} records in ${elapsedMs}ms`)
  return result
}

function sampleBoundaryPoints(boundary: unknown, steps = 28): Array<{ lat: number; lng: number }> {
  const box = boundaryBBox(boundary)
  if (!box) return []
  const points: Array<{ lat: number; lng: number }> = []
  const lngSpan = box.maxLng - box.minLng || 0.0001
  const latSpan = box.maxLat - box.minLat || 0.0001
  for (let i = 0; i <= steps; i++) {
    for (let j = 0; j <= steps; j++) {
      const lng = box.minLng + (lngSpan * i) / steps
      const lat = box.minLat + (latSpan * j) / steps
      if (pointInBoundary(lat, lng, boundary)) points.push({ lat, lng })
    }
  }
  const centroid = boundaryCentroid(boundary)
  if (centroid && pointInBoundary(centroid.lat, centroid.lng, boundary)) points.push(centroid)
  return points
}

/** Parent with the largest sampled overlap. Used when child and parent sets do not nest. */
export function largestOverlapParentId(
  childBoundary: unknown,
  parents: Array<{ id: number; boundary: unknown }>,
): number | null {
  const samples = sampleBoundaryPoints(childBoundary)
  if (samples.length === 0) return null
  let bestId: number | null = null
  let bestCount = 0
  for (const parent of parents) {
    let count = 0
    for (const point of samples) {
      if (pointInBoundary(point.lat, point.lng, parent.boundary)) count += 1
    }
    if (count > bestCount) {
      bestCount = count
      bestId = parent.id
    }
  }
  return bestCount > 0 ? bestId : null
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
