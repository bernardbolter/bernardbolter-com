import type { Payload } from 'payload'

import { photoCanBePainted } from '@/lib/mapFeeds/canBePainted'
import { smallPhotoImage } from '@/lib/mapFeeds/images'
import { PHOTO_FEED_SELECT, loadNeighbourhoodIndex } from '@/lib/mapFeeds/load'
import type { FeedLocale } from '@/lib/mapFeeds/locale'
import { photographPlace, publicNeighbourhoodRef } from '@/lib/mapFeeds/place'
import { photoYearFields } from '@/lib/mapFeeds/photoYear'
import { relationId } from '@/lib/sourcePhotos/fits'

export function captureTechnologyName(value: unknown): string | null {
  if (!value || typeof value !== 'object') return null
  const name = (value as { name?: unknown }).name
  if (typeof name === 'string' && name.trim()) return name
  if (name && typeof name === 'object') {
    const en = (name as { en?: unknown }).en
    if (typeof en === 'string' && en.trim()) return en
  }
  return null
}

export async function buildPhotographsFeed(payload: Payload, locale: FeedLocale) {
  const [photos, neighbourhoods] = await Promise.all([
    payload.find({
      collection: 'source-photos',
      where: {
        and: [
          { published: { equals: true } },
          { sourceType: { not_equals: 'client' } },
          { objectLat: { exists: true } },
          { objectLng: { exists: true } },
        ],
      },
      limit: 2000,
      pagination: false,
      depth: 1,
      locale,
      fallbackLocale: 'en',
      overrideAccess: true,
      select: PHOTO_FEED_SELECT,
    }),
    loadNeighbourhoodIndex(payload, locale),
  ])

  const photographs = photos.docs
    .map((photo) => {
      const place = photographPlace(photo)
      if (!place) return null
      const neighbourhoodId = relationId(photo.neighbourhood)
      const neighbourhood =
        neighbourhoodId != null
          ? neighbourhoods.find((item) => item.id === neighbourhoodId) ?? null
          : null
      return {
        id: photo.id,
        title: typeof photo.title === 'string' ? photo.title : `Photo ${photo.id}`,
        ...photoYearFields(photo),
        place,
        neighbourhood: publicNeighbourhoodRef(neighbourhood),
        image: smallPhotoImage(photo),
        captureTechnology: captureTechnologyName(photo.imageCaptureType),
        captureNote: typeof photo.captureNote === 'string' ? photo.captureNote : null,
        credit: typeof photo.credit === 'string' ? photo.credit : null,
        canBePainted: photoCanBePainted(photo),
        fitsA4: photo.fitsA4 === true,
        fitsA3: photo.fitsA3 === true,
      }
    })
    .filter((photo): photo is NonNullable<typeof photo> => photo != null)

  return { locale, photographs }
}
