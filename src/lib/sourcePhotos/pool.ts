import { haversineKm } from '@/lib/sourcePhotos/geo'

export type PoolPhoto = {
  id: number
  title: string
  year: string
  webImage: {
    url: string | null
    w400: string | null
    w800: string | null
    w1200: string | null
  }
  fitsA4: boolean
  fitsA3: boolean
  status: string
  depicts: string[]
}

export type PoolNeighbourhood = {
  id: number
  slug: string
  name: string
  city: string
  centroidLat: number | null
  centroidLng: number | null
  neighbourIds: number[]
}

export type PoolGroup = {
  neighbourhood: { slug: string; name: string } | null
  distanceKm: number | null
  photos: PoolPhoto[]
}

function distanceBetween(
  origin: { lat: number; lng: number } | null,
  neighbourhood: PoolNeighbourhood | undefined,
): number | null {
  if (!origin || !neighbourhood) return null
  if (neighbourhood.centroidLat == null || neighbourhood.centroidLng == null) return null
  return haversineKm(origin.lat, origin.lng, neighbourhood.centroidLat, neighbourhood.centroidLng)
}

/**
 * Order: own neighbourhood → its neighbours by centroid distance → rest of city by distance.
 */
export function groupPoolPhotos(args: {
  photos: Array<PoolPhoto & { neighbourhoodId: number | null }>
  neighbourhoods: PoolNeighbourhood[]
  originNeighbourhoodId: number | null
  originPoint: { lat: number; lng: number } | null
  city?: string | null
  limit: number
}): PoolGroup[] {
  const byId = new Map(args.neighbourhoods.map((item) => [item.id, item]))
  const origin = args.originNeighbourhoodId != null ? byId.get(args.originNeighbourhoodId) : undefined
  const originPoint =
    args.originPoint ??
    (origin?.centroidLat != null && origin.centroidLng != null
      ? { lat: origin.centroidLat, lng: origin.centroidLng }
      : null)

  const city = args.city ?? origin?.city ?? null
  const inCity = args.neighbourhoods.filter((item) => !city || item.city === city)
  const neighbourSet = new Set(origin?.neighbourIds ?? [])

  const buckets = new Map<number | 'none', Array<PoolPhoto & { neighbourhoodId: number | null }>>()
  for (const photo of args.photos) {
    const key = photo.neighbourhoodId ?? 'none'
    const list = buckets.get(key) ?? []
    list.push(photo)
    buckets.set(key, list)
  }

  const groups: PoolGroup[] = []
  const pushGroup = (neighbourhood: PoolNeighbourhood | undefined, photos: typeof args.photos) => {
    if (photos.length === 0) return
    groups.push({
      neighbourhood: neighbourhood ? { slug: neighbourhood.slug, name: neighbourhood.name } : null,
      distanceKm: distanceBetween(originPoint, neighbourhood),
      photos: photos.map(({ neighbourhoodId: _neighbourhoodId, ...photo }) => photo),
    })
  }

  if (origin) {
    pushGroup(origin, buckets.get(origin.id) ?? [])
  }

  const neighbours = inCity
    .filter((item) => neighbourSet.has(item.id) && item.id !== origin?.id)
    .sort((a, b) => (distanceBetween(originPoint, a) ?? Infinity) - (distanceBetween(originPoint, b) ?? Infinity))
  for (const neighbourhood of neighbours) {
    pushGroup(neighbourhood, buckets.get(neighbourhood.id) ?? [])
  }

  const rest = inCity
    .filter((item) => item.id !== origin?.id && !neighbourSet.has(item.id))
    .sort((a, b) => (distanceBetween(originPoint, a) ?? Infinity) - (distanceBetween(originPoint, b) ?? Infinity))
  for (const neighbourhood of rest) {
    pushGroup(neighbourhood, buckets.get(neighbourhood.id) ?? [])
  }

  if (!origin) {
    const unassigned = buckets.get('none') ?? []
    pushGroup(undefined, unassigned)
  }

  let remaining = args.limit
  const limited: PoolGroup[] = []
  for (const group of groups) {
    if (remaining <= 0) break
    const photos = group.photos.slice(0, remaining)
    remaining -= photos.length
    limited.push({ ...group, photos })
  }
  return limited
}
