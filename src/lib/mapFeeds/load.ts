import type { Payload } from 'payload'

import { cityRelationId, cityRelationName, cityRelationSlug } from '@/lib/sourcePhotos/cityRelation'
import type { FeedLocale } from '@/lib/mapFeeds/locale'
import type { PlaceNeighbourhood } from '@/lib/mapFeeds/place'

export const MAP_SERIES = ['a-colorful-history', 'gates-of-perception', 'mediums-of-perception'] as const

export const ARTWORK_FEED_SELECT = {
  slug: true,
  title: true,
  seriesSlug: true,
  yearCreated: true,
  availabilityStatus: true,
  city: true,
  country: true,
  primaryImage: true,
  status: true,
  ach: {
    sourcePhotoLinks: {
      photo: true,
      role: true,
    },
    mapAndTour: {
      lat: true,
      lng: true,
      tourStopCopy: true,
    },
  },
} as const

export const PHOTO_FEED_SELECT = {
  title: true,
  published: true,
  use: true,
  status: true,
  sourceType: true,
  webImage: true,
  approximateDate: true,
  approximateDateYear: true,
  dateFrom: true,
  dateTo: true,
  datePrecision: true,
  objectLat: true,
  objectLng: true,
  neighbourhood: true,
  city: true,
  imageCaptureType: true,
  captureNote: true,
  credit: true,
  fitsA4: true,
  fitsA3: true,
} as const

export const NEIGHBOURHOOD_FEED_SELECT = {
  slug: true,
  name: true,
  city: true,
  level: true,
  published: true,
  hidden: true,
  outline: true,
  streets: true,
  streetsCredit: true,
  intro: true,
  attribution: true,
  neighbours: true,
  boundary: true,
  centroidLat: true,
  centroidLng: true,
} as const

export async function loadNeighbourhoodIndex(
  payload: Payload,
  locale: FeedLocale,
): Promise<PlaceNeighbourhood[]> {
  const found = await payload.find({
    collection: 'neighbourhoods',
    limit: 2000,
    pagination: false,
    depth: 1,
    locale,
    fallbackLocale: 'en',
    overrideAccess: true,
    select: NEIGHBOURHOOD_FEED_SELECT,
  })

  return found.docs.map((doc) => {
    const city = doc.city
    return {
      id: doc.id,
      slug: doc.slug,
      name: typeof doc.name === 'string' ? doc.name : doc.slug,
      citySlug: cityRelationSlug(city) ?? (doc.level === 'city' ? doc.slug : null),
      cityName:
        cityRelationName(city) ??
        (doc.level === 'city' ? (typeof doc.name === 'string' ? doc.name : doc.slug) : null),
      boundary: doc.boundary,
      cityId: doc.level === 'city' ? doc.id : cityRelationId(city),
      level: doc.level,
      hidden: doc.hidden,
      published: doc.published,
      centroidLat: doc.centroidLat ?? null,
      centroidLng: doc.centroidLng ?? null,
    }
  })
}

export function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}
