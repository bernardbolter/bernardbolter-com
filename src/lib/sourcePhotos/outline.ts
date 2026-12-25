import {
  parseGeoJsonBoundary,
  type GeoJsonBoundary,
  type GeoJsonMultiPolygon,
  type GeoJsonPolygon,
} from '@/lib/sourcePhotos/geo'

type Position = [number, number]

const DEFAULT_TOLERANCE_DEG = 0.0008
const QUANTIZE = 1e6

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

function quantize(value: number): number {
  return Math.round(value * QUANTIZE) / QUANTIZE
}

function keyOf(point: Position): string {
  return `${quantize(point[0])},${quantize(point[1])}`
}

function pointOf(key: string): Position {
  const [lng, lat] = key.split(',').map(Number)
  return [lng, lat]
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

function ringsOf(boundary: GeoJsonBoundary): Position[][] {
  if (boundary.type === 'Polygon') return boundary.coordinates as Position[][]
  return (boundary.coordinates as Position[][][]).flat()
}

function closeRing(points: Position[]): Position[] {
  if (points.length === 0) return points
  const first = points[0]
  const last = points[points.length - 1]
  if (first[0] === last[0] && first[1] === last[1]) return points
  return points.concat([[first[0], first[1]]])
}

function undirectedEdge(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`
}

type Arc = {
  id: string
  keys: string[]
}

type RingArcUse = {
  id: string
  start: string
  end: string
}

function arcId(keys: string[]): string {
  const forward = keys.join('>')
  const backward = [...keys].reverse().join('>')
  return forward < backward ? forward : backward
}

function buildArcs(rings: Position[][]): { arcs: Map<string, Arc>; ringArcs: RingArcUse[][] } {
  const neighbours = new Map<string, Set<string>>()
  const addNeighbour = (a: string, b: string) => {
    if (a === b) return
    const left = neighbours.get(a) ?? new Set<string>()
    left.add(b)
    neighbours.set(a, left)
    const right = neighbours.get(b) ?? new Set<string>()
    right.add(a)
    neighbours.set(b, right)
  }

  const ringKeys: string[][] = []
  for (const ring of rings) {
    const keys: string[] = []
    for (const point of ring) {
      if (!isPosition(point)) continue
      const key = keyOf(point)
      if (keys.length === 0 || keys[keys.length - 1] !== key) keys.push(key)
    }
    if (keys.length >= 2 && keys[0] === keys[keys.length - 1]) keys.pop()
    if (keys.length < 3) {
      ringKeys.push([])
      continue
    }
    for (let i = 0; i < keys.length; i++) {
      addNeighbour(keys[i], keys[(i + 1) % keys.length])
    }
    ringKeys.push(keys)
  }

  const isJunction = (key: string) => (neighbours.get(key)?.size ?? 0) !== 2
  const arcs = new Map<string, Arc>()
  const ringArcs: RingArcUse[][] = []

  for (const keys of ringKeys) {
    if (keys.length < 3) {
      ringArcs.push([])
      continue
    }
    const start = keys.findIndex((key) => isJunction(key))
    const walk = start === -1 ? keys.concat([keys[0]]) : keys.slice(start).concat(keys.slice(0, start), [keys[start]])
    const ids: RingArcUse[] = []
    let current: string[] = [walk[0]]
    for (let i = 1; i < walk.length; i++) {
      current.push(walk[i])
      const atEnd = i === walk.length - 1
      if (atEnd || isJunction(walk[i])) {
        if (current.length >= 2) {
          const id = arcId(current)
          if (!arcs.has(id)) {
            arcs.set(id, {
              id,
              keys: current[0] < current[current.length - 1] ? current : [...current].reverse(),
            })
          }
          ids.push({ id, start: current[0], end: current[current.length - 1] })
        }
        current = [walk[i]]
      }
    }
    ringArcs.push(ids)
  }

  return { arcs, ringArcs }
}

function simplifyArc(arc: Arc, tolerance: number): Position[] {
  const points = arc.keys.map(pointOf)
  if (points.length <= 2) return points
  const simplified = douglasPeucker(points, tolerance)
  return simplified.length >= 2 ? simplified : [points[0], points[points.length - 1]]
}

function reconstructRing(
  original: Position[],
  uses: RingArcUse[],
  simplified: Map<string, Position[]>,
): Position[] {
  if (uses.length === 0) return closeRing(original.map((point) => [quantize(point[0]), quantize(point[1])]))
  const out: Position[] = []
  for (const use of uses) {
    const geom = simplified.get(use.id)
    if (!geom || geom.length === 0) continue
    const oriented = keyOf(geom[0]) === use.start ? geom : [...geom].reverse()
    const slice = out.length === 0 ? oriented : oriented.slice(1)
    for (const point of slice) {
      if (out.length === 0 || out[out.length - 1][0] !== point[0] || out[out.length - 1][1] !== point[1]) {
        out.push([point[0], point[1]])
      }
    }
  }
  const closed = closeRing(out)
  return closed.length >= 4 ? closed : closeRing(original.map((point) => [quantize(point[0]), quantize(point[1])]))
}

function rebuildBoundary(
  boundary: GeoJsonBoundary,
  ringArcs: RingArcUse[][],
  ringOffset: { value: number },
  simplified: Map<string, Position[]>,
): GeoJsonBoundary {
  const rebuildPolygon = (polygon: Position[][]): Position[][] =>
    polygon.map((ring) => {
      const ids = ringArcs[ringOffset.value] ?? []
      ringOffset.value += 1
      return reconstructRing(ring, ids, simplified)
    })

  if (boundary.type === 'Polygon') {
    return { type: 'Polygon', coordinates: rebuildPolygon(boundary.coordinates as Position[][]) }
  }
  return {
    type: 'MultiPolygon',
    coordinates: (boundary.coordinates as Position[][][]).map((polygon) => rebuildPolygon(polygon)),
  }
}

export type OutlineInput = {
  id: number
  boundary: unknown
}

/**
 * Simplify every boundary in one set together. Shared borders are simplified
 * once, so neighbouring outlines keep the same edge.
 */
export function simplifySharedOutlines(
  inputs: OutlineInput[],
  tolerance = DEFAULT_TOLERANCE_DEG,
): Map<number, GeoJsonBoundary> {
  const parsed = inputs
    .map((input) => ({ id: input.id, boundary: parseGeoJsonBoundary(input.boundary) }))
    .filter((input): input is { id: number; boundary: GeoJsonBoundary } => Boolean(input.boundary))

  const allRings: Position[][] = []
  const ringCounts: number[] = []
  for (const item of parsed) {
    const rings = ringsOf(item.boundary)
    ringCounts.push(rings.length)
    allRings.push(...rings)
  }

  const { arcs, ringArcs } = buildArcs(allRings)
  const simplified = new Map<string, Position[]>()
  for (const arc of arcs.values()) simplified.set(arc.id, simplifyArc(arc, tolerance))

  const out = new Map<number, GeoJsonBoundary>()
  const offset = { value: 0 }
  parsed.forEach((item, index) => {
    const count = ringCounts[index]
    const slice = ringArcs.slice(offset.value, offset.value + count)
    const localOffset = { value: 0 }
    out.set(item.id, rebuildBoundary(item.boundary, slice, localOffset, simplified))
    offset.value += count
  })
  return out
}

export function outlineByteSize(outlines: Iterable<unknown>): number {
  let total = 0
  for (const outline of outlines) total += Buffer.byteLength(JSON.stringify(outline ?? null), 'utf8')
  return total
}

export function validateGeoJsonLine(value: unknown): true | string {
  if (value == null) return true
  if (!value || typeof value !== 'object') {
    return 'line must be a GeoJSON LineString or MultiLineString.'
  }
  const record = value as Record<string, unknown>
  const isLine = (coords: unknown) =>
    Array.isArray(coords) && coords.length >= 2 && coords.every(isPosition)
  if (record.type === 'LineString' && isLine(record.coordinates)) return true
  if (
    record.type === 'MultiLineString' &&
    Array.isArray(record.coordinates) &&
    record.coordinates.length >= 1 &&
    record.coordinates.every(isLine)
  ) {
    return true
  }
  return 'line must be a GeoJSON LineString or MultiLineString with [lng, lat] positions.'
}

export function validateStreets(value: unknown): true | string {
  if (value == null) return true
  if (validateGeoJsonLine(value) === true) return true
  if (!value || typeof value !== 'object') {
    return 'streets must be GeoJSON lines.'
  }
  const record = value as Record<string, unknown>
  if (record.type === 'Feature' && record.geometry) return validateStreets(record.geometry)
  if (record.type === 'FeatureCollection' && Array.isArray(record.features)) {
    for (const feature of record.features) {
      const result = validateStreets(feature)
      if (result !== true) return result
    }
    return true
  }
  return 'streets must be a GeoJSON LineString, MultiLineString, Feature, or FeatureCollection of lines.'
}

export type { GeoJsonBoundary, GeoJsonMultiPolygon, GeoJsonPolygon }
