import type { Payload } from 'payload'

import { lexicalToPlain } from '@/lib/artOfficial/lexicalToPlain'
import { smallArtworkImage, smallMediaImage, smallPhotoImage } from '@/lib/mapFeeds/images'
import {
  ARTWORK_FEED_SELECT,
  PHOTO_FEED_SELECT,
  loadNeighbourhoodIndex,
} from '@/lib/mapFeeds/load'
import type { FeedLocale } from '@/lib/mapFeeds/locale'
import {
  neighbourhoodForPainting,
  paintingPlace,
  publicNeighbourhoodRef,
} from '@/lib/mapFeeds/place'
import { photoYearFields } from '@/lib/mapFeeds/photoYear'
import { firstMainPhotoId, sourcePhotoLinksFromAch } from '@/lib/sourcePhotos/links'
import { artworkIdFromStop } from '@/lib/tours/stops'

function plain(value: unknown): string | null {
  if (typeof value === 'string') return value.trim() || null
  const text = lexicalToPlain(value).replace(/\s+/g, ' ').trim()
  return text || null
}

export async function buildTourFeed(payload: Payload, locale: FeedLocale, slug: string) {
  const found = await payload.find({
    collection: 'tours',
    where: {
      and: [{ slug: { equals: slug } }, { published: { equals: true } }],
    },
    limit: 1,
    depth: 1,
    locale,
    fallbackLocale: 'en',
    overrideAccess: true,
    select: {
      title: true,
      idea: true,
      introduction: true,
      closing: true,
      slug: true,
      published: true,
      stops: {
        artwork: true,
        image: true,
        caption: true,
        credit: true,
      },
      line: true,
      lineLabel: true,
      lineCredit: true,
    },
  })
  const tour = found.docs[0]
  if (!tour) return null

  const stopIds = (tour.stops ?? [])
    .map((stop) => artworkIdFromStop(stop))
    .filter((id): id is number => id != null)

  const artworks =
    stopIds.length === 0
      ? { docs: [] }
      : await payload.find({
          collection: 'artworks',
          where: {
            and: [{ id: { in: stopIds } }, { status: { equals: 'published' } }],
          },
          limit: stopIds.length,
          pagination: false,
          depth: 1,
          locale,
          fallbackLocale: 'en',
          overrideAccess: true,
          select: ARTWORK_FEED_SELECT,
        })
  const artworkById = new Map(artworks.docs.map((artwork) => [artwork.id, artwork]))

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
          depth: 1,
          locale,
          fallbackLocale: 'en',
          overrideAccess: true,
          select: PHOTO_FEED_SELECT,
        })
  const photoById = new Map(photos.docs.map((photo) => [photo.id, photo]))
  const neighbourhoods = await loadNeighbourhoodIndex(payload, locale)

  const stops = []
  for (const stop of tour.stops ?? []) {
    const artworkId = artworkIdFromStop(stop)
    if (artworkId == null) continue
    const artwork = artworkById.get(artworkId)
    if (!artwork) continue
    const photoId = firstMainPhotoId(sourcePhotoLinksFromAch(artwork.ach))
    const photo = photoId != null ? photoById.get(photoId) ?? null : null
    const paintingPin = {
      lat: artwork.ach?.mapAndTour?.lat ?? null,
      lng: artwork.ach?.mapAndTour?.lng ?? null,
    }
    const neighbourhood = neighbourhoodForPainting({
      photo,
      painting: paintingPin,
      neighbourhoods,
    })
    stops.push({
      painting: {
        slug: artwork.slug,
        title: artwork.title,
        year: artwork.yearCreated ?? null,
        image: smallArtworkImage(artwork),
      },
      tourText: plain(artwork.ach?.mapAndTour?.tourStopCopy),
      photograph: photo
        ? {
            image: smallPhotoImage(photo),
            year: photoYearFields(photo),
            credit: typeof photo.credit === 'string' ? photo.credit : null,
          }
        : null,
      extraImage: stop.image
        ? {
            image: smallMediaImage(stop.image),
            caption: typeof stop.caption === 'string' ? stop.caption : null,
            credit: typeof stop.credit === 'string' ? stop.credit : null,
          }
        : null,
      place: paintingPlace(photo, paintingPin),
      neighbourhood: publicNeighbourhoodRef(neighbourhood),
    })
  }

  return {
    locale,
    slug: tour.slug,
    title: tour.title,
    idea: tour.idea ?? null,
    introduction: tour.introduction ?? null,
    closing: tour.closing ?? null,
    line: tour.line ?? null,
    lineLabel: tour.lineLabel ?? null,
    lineCredit: tour.lineCredit ?? null,
    stops,
  }
}
