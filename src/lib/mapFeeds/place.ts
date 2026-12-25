import { findSmallestContainingBoundaryId } from '@/lib/sourcePhotos/geo'
import { cityRelationId } from '@/lib/sourcePhotos/cityRelation'
import { relationId } from '@/lib/sourcePhotos/fits'

export type FeedPlace = { lat: number; lng: number }

export type PlacePhoto = {
  id: number
  objectLat?: number | null
  objectLng?: number | null
  neighbourhood?: unknown
  city?: unknown
}

export type PlacePainting = {
  lat?: number | null
  lng?: number | null
}

export type PlaceNeighbourhood = {
  id: number
  slug: string
  name: string
  citySlug: string | null
  cityName: string | null
  boundary: unknown
  cityId: number | null
  level?: string | null
  hidden?: boolean | null
  published?: boolean | null
  centroidLat?: number | null
  centroidLng?: number | null
}

function finitePair(lat: unknown, lng: unknown): FeedPlace | null {
  if (typeof lat !== 'number' || typeof lng !== 'number') return null
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  return { lat, lng }
}

/** Photograph object pin first, then the painting pin, otherwise no place. */
export function paintingPlace(photo: PlacePhoto | null | undefined, painting: PlacePainting): FeedPlace | null {
  const fromPhoto = finitePair(photo?.objectLat, photo?.objectLng)
  if (fromPhoto) return fromPhoto
  return finitePair(painting.lat, painting.lng)
}

export function photographPlace(photo: PlacePhoto): FeedPlace | null {
  return finitePair(photo.objectLat, photo.objectLng)
}

export function neighbourhoodForPainting(args: {
  photo: PlacePhoto | null | undefined
  painting: PlacePainting
  neighbourhoods: PlaceNeighbourhood[]
}): PlaceNeighbourhood | null {
  if (args.photo) {
    const photoNeighbourhoodId = relationId(args.photo.neighbourhood)
    if (photoNeighbourhoodId != null) {
      return args.neighbourhoods.find((item) => item.id === photoNeighbourhoodId) ?? null
    }
  }

  const place = paintingPlace(null, args.painting)
  if (!place) return null
  const matchId = findSmallestContainingBoundaryId(
    place.lat,
    place.lng,
    args.neighbourhoods
      .filter((item) => item.hidden !== true && item.level !== 'city')
      .map((item) => ({
        id: item.id,
        boundary: item.boundary,
        city: item.cityId,
        level: item.level,
      })),
  )
  if (matchId == null) return null
  return args.neighbourhoods.find((item) => item.id === matchId) ?? null
}

export function publicNeighbourhoodRef(
  neighbourhood: PlaceNeighbourhood | null,
): { slug: string; name: string; city: string | null } | null {
  if (!neighbourhood || neighbourhood.published !== true) return null
  return {
    slug: neighbourhood.slug,
    name: neighbourhood.name,
    city: neighbourhood.citySlug,
  }
}

export function cityIdOf(value: unknown): number | null {
  return cityRelationId(value)
}
