import type { Payload } from 'payload'

import { firstMainPhotoId, sourcePhotoLinksFromAch } from '@/lib/sourcePhotos/links'
import { photoYearFields } from '@/lib/mapFeeds/photoYear'
import { smallArtworkImage } from '@/lib/mapFeeds/images'
import {
  ARTWORK_FEED_SELECT,
  MAP_SERIES,
  PHOTO_FEED_SELECT,
  loadNeighbourhoodIndex,
} from '@/lib/mapFeeds/load'
import type { FeedLocale } from '@/lib/mapFeeds/locale'
import {
  neighbourhoodForPainting,
  paintingPlace,
  publicNeighbourhoodRef,
} from '@/lib/mapFeeds/place'

export async function buildPaintingsFeed(payload: Payload, locale: FeedLocale) {
  const [artworks, neighbourhoods] = await Promise.all([
    payload.find({
      collection: 'artworks',
      where: {
        and: [
          { status: { equals: 'published' } },
          { seriesSlug: { in: [...MAP_SERIES] } },
        ],
      },
      limit: 500,
      pagination: false,
      depth: 1,
      locale,
      fallbackLocale: 'en',
      overrideAccess: true,
      select: ARTWORK_FEED_SELECT,
    }),
    loadNeighbourhoodIndex(payload, locale),
  ])

  const photoIds = [
    ...new Set(
      artworks.docs
        .map((artwork) => firstMainPhotoId(sourcePhotoLinksFromAch(artwork.ach)))
        .filter((id): id is number => id != null),
    ),
  ]

  const photos =
    photoIds.length === 0
      ? { docs: [] }
      : await payload.find({
          collection: 'source-photos',
          where: {
            and: [
              { id: { in: photoIds } },
              { published: { equals: true } },
              { sourceType: { not_equals: 'client' } },
            ],
          },
          limit: photoIds.length,
          pagination: false,
          depth: 0,
          locale,
          fallbackLocale: 'en',
          overrideAccess: true,
          select: PHOTO_FEED_SELECT,
        })
  const photoById = new Map(photos.docs.map((photo) => [photo.id, photo]))

  const paintings = artworks.docs.map((artwork) => {
    const photoId = firstMainPhotoId(sourcePhotoLinksFromAch(artwork.ach))
    const photo = photoId != null ? photoById.get(photoId) ?? null : null
    const map = artwork.ach?.mapAndTour
    const paintingPin = { lat: map?.lat ?? null, lng: map?.lng ?? null }
    const place = paintingPlace(photo, paintingPin)
    const neighbourhood = neighbourhoodForPainting({
      photo,
      painting: paintingPin,
      neighbourhoods,
    })
    return {
      slug: artwork.slug,
      title: artwork.title,
      series: artwork.seriesSlug,
      paintingYear: artwork.yearCreated ?? null,
      photographYear: photo ? photoYearFields(photo) : null,
      photographId: photo ? photo.id : null,
      place,
      neighbourhood: publicNeighbourhoodRef(neighbourhood),
      city: typeof artwork.city === 'string' ? artwork.city : null,
      country: typeof artwork.country === 'string' ? artwork.country : null,
      saleStatus: artwork.availabilityStatus ?? null,
      image: smallArtworkImage(artwork),
    }
  })

  return { locale, paintings }
}
