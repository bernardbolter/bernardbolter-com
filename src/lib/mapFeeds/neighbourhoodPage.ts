import type { Payload } from 'payload'

import { lexicalToPlain } from '@/lib/artOfficial/lexicalToPlain'
import { photoCanBePainted } from '@/lib/mapFeeds/canBePainted'
import { photoImageSizes, smallArtworkImage, smallPhotoImage } from '@/lib/mapFeeds/images'
import { photographPlace, publicNeighbourhoodRef } from '@/lib/mapFeeds/place'
import { captureTechnologyName } from '@/lib/mapFeeds/photographs'
import {
  ARTWORK_FEED_SELECT,
  MAP_SERIES,
  PHOTO_FEED_SELECT,
  loadNeighbourhoodIndex,
} from '@/lib/mapFeeds/load'
import type { FeedLocale } from '@/lib/mapFeeds/locale'
import { neighbourhoodForPainting, paintingPlace } from '@/lib/mapFeeds/place'
import { photoYearFields } from '@/lib/mapFeeds/photoYear'
import { firstMainPhotoId, sourcePhotoLinksFromAch } from '@/lib/sourcePhotos/links'
import { relationId } from '@/lib/sourcePhotos/fits'
import { groupPoolPhotos, type PoolPhoto } from '@/lib/sourcePhotos/pool'

export async function buildNeighbourhoodPage(args: {
  payload: Payload
  locale: FeedLocale
  citySlug: string
  neighbourhoodSlug: string
  near: { lat: number; lng: number } | null
}) {
  const { payload, locale, citySlug, neighbourhoodSlug, near } = args
  const cityFound = await payload.find({
    collection: 'neighbourhoods',
    where: { and: [{ slug: { equals: citySlug } }, { level: { equals: 'city' } }] },
    limit: 1,
    depth: 0,
    locale,
    fallbackLocale: 'en',
    overrideAccess: true,
    select: { slug: true, name: true, published: true, attribution: true },
  })
  const city = cityFound.docs[0]
  if (!city || city.published !== true) return null

  const found = await payload.find({
    collection: 'neighbourhoods',
    where: {
      and: [
        { slug: { equals: neighbourhoodSlug } },
        { city: { equals: city.id } },
        { published: { equals: true } },
      ],
    },
    limit: 1,
    depth: 1,
    locale,
    fallbackLocale: 'en',
    overrideAccess: true,
    select: {
      slug: true,
      name: true,
      intro: true,
      outline: true,
      streets: true,
      streetsCredit: true,
      attribution: true,
      neighbours: true,
      city: true,
      published: true,
      hidden: true,
      centroidLat: true,
      centroidLng: true,
    },
  })
  const neighbourhood = found.docs[0]
  if (!neighbourhood || neighbourhood.hidden === true) return null

  const index = await loadNeighbourhoodIndex(payload, locale)
  const neighbourIds = Array.isArray(neighbourhood.neighbours)
    ? neighbourhood.neighbours.map((item) => relationId(item)).filter((id): id is number => id != null)
    : []
  const neighbours = neighbourIds
    .map((id) => index.find((item) => item.id === id))
    .filter((item): item is NonNullable<typeof item> => item != null)
    .map((item) => ({
      slug: item.slug,
      name: item.name,
      published: item.published === true,
      centre:
        typeof item.centroidLat === 'number' && typeof item.centroidLng === 'number'
          ? { lat: item.centroidLat, lng: item.centroidLng }
          : null,
    }))

  const artworks = await payload.find({
    collection: 'artworks',
    where: {
      and: [{ status: { equals: 'published' } }, { seriesSlug: { in: [...MAP_SERIES] } }],
    },
    limit: 500,
    pagination: false,
    depth: 1,
    locale,
    fallbackLocale: 'en',
    overrideAccess: true,
    select: ARTWORK_FEED_SELECT,
  })

  const photoIds = [
    ...new Set(
      artworks.docs
        .map((artwork) => firstMainPhotoId(sourcePhotoLinksFromAch(artwork.ach)))
        .filter((id): id is number => id != null),
    ),
  ]
  const linkedPhotos =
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
  const photoById = new Map(linkedPhotos.docs.map((photo) => [photo.id, photo]))

  const paintings = artworks.docs
    .map((artwork) => {
      const photoId = firstMainPhotoId(sourcePhotoLinksFromAch(artwork.ach))
      const photo = photoId != null ? photoById.get(photoId) ?? null : null
      const paintingPin = {
        lat: artwork.ach?.mapAndTour?.lat ?? null,
        lng: artwork.ach?.mapAndTour?.lng ?? null,
      }
      const placed = neighbourhoodForPainting({ photo, painting: paintingPin, neighbourhoods: index })
      if (!placed || placed.id !== neighbourhood.id) return null
      return {
        slug: artwork.slug,
        title: artwork.title,
        series: artwork.seriesSlug,
        paintingYear: artwork.yearCreated ?? null,
        photographYear: photo ? photoYearFields(photo) : null,
        place: paintingPlace(photo, paintingPin),
        saleStatus: artwork.availabilityStatus ?? null,
        image: smallArtworkImage(artwork),
      }
    })
    .filter((item): item is NonNullable<typeof item> => item != null)

  const photos = await payload.find({
    collection: 'source-photos',
    where: {
      and: [
        { published: { equals: true } },
        { use: { equals: 'paintable' } },
        { status: { in: ['available', 'open-for-repainting'] } },
        { sourceType: { not_equals: 'client' } },
        { city: { equals: city.id } },
      ],
    },
    limit: 500,
    pagination: false,
    depth: 1,
    locale,
    fallbackLocale: 'en',
    overrideAccess: true,
    select: PHOTO_FEED_SELECT,
  })

  const paintablePhotoById = new Map(photos.docs.map((photo) => [photo.id, photo]))
  const poolPhotos: Array<PoolPhoto & { neighbourhoodId: number | null }> = photos.docs
    .filter((photo) => photoCanBePainted(photo))
    .map((photo) => ({
      id: photo.id,
      title: typeof photo.title === 'string' ? photo.title : `Photo ${photo.id}`,
      year: photoYearFields(photo).year ?? '',
      webImage: {
        url: smallPhotoImage(photo),
        w400: smallPhotoImage(photo),
        w800: null,
        w1200: null,
      },
      fitsA4: false,
      fitsA3: false,
      status: photo.status ?? 'available',
      depicts: [],
      neighbourhoodId: relationId(photo.neighbourhood),
    }))

  const photographRecord = (item: PoolPhoto) => {
    const photo = paintablePhotoById.get(item.id)
    if (!photo) return null
    const neighbourhoodId = relationId(photo.neighbourhood)
    const placed =
      neighbourhoodId != null ? index.find((entry) => entry.id === neighbourhoodId) ?? null : null
    return {
      id: photo.id,
      title: typeof photo.title === 'string' ? photo.title : `Photo ${photo.id}`,
      ...photoYearFields(photo),
      place: photographPlace(photo),
      neighbourhood: publicNeighbourhoodRef(placed),
      ...photoImageSizes(photo),
      captureTechnology: captureTechnologyName(photo.imageCaptureType),
      captureNote: typeof photo.captureNote === 'string' ? photo.captureNote : null,
      credit: typeof photo.credit === 'string' ? photo.credit : null,
      canBePainted: true,
      fitsA4: photo.fitsA4 === true,
      fitsA3: photo.fitsA3 === true,
    }
  }

  const cityNeighbourhoods = index.filter(
    (item) => item.hidden !== true && (item.cityId === city.id || item.id === city.id),
  )
  const groups = groupPoolPhotos({
    photos: poolPhotos,
    neighbourhoods: cityNeighbourhoods.map((item) => ({
      id: item.id,
      slug: item.slug,
      name: item.name,
      city: item.citySlug ?? citySlug,
      centroidLat: item.centroidLat ?? null,
      centroidLng: item.centroidLng ?? null,
      neighbourIds: item.id === neighbourhood.id ? neighbourIds : [],
    })),
    originNeighbourhoodId: neighbourhood.id,
    originPoint: near,
    city: citySlug,
    limit: 500,
  })

  const here = groups.find((group) => group.neighbourhood?.slug === neighbourhood.slug)?.photos ?? []
  const neighbourSlugs = new Set(neighbours.map((item) => item.slug))
  const closeBy = groups
    .filter((group) => group.neighbourhood && neighbourSlugs.has(group.neighbourhood.slug))
    .flatMap((group) => group.photos)
  const rest = groups
    .filter(
      (group) =>
        group.neighbourhood &&
        group.neighbourhood.slug !== neighbourhood.slug &&
        !neighbourSlugs.has(group.neighbourhood.slug),
    )
    .flatMap((group) => group.photos)

  const intro =
    typeof neighbourhood.intro === 'string'
      ? neighbourhood.intro
      : lexicalToPlain(neighbourhood.intro).trim() || null

  return {
    locale,
    slug: neighbourhood.slug,
    name: typeof neighbourhood.name === 'string' ? neighbourhood.name : neighbourhood.slug,
    city: {
      slug: city.slug,
      name: typeof city.name === 'string' ? city.name : city.slug,
    },
    intro,
    outline: neighbourhood.outline ?? null,
    streets: neighbourhood.streets ?? null,
    credits: {
      outline: typeof city.attribution === 'string' ? city.attribution : neighbourhood.attribution ?? null,
      streets: typeof neighbourhood.streetsCredit === 'string' ? neighbourhood.streetsCredit : null,
    },
    neighbours,
    paintings,
    photographs: {
      here: here.map(photographRecord).filter((item) => item != null),
      closeBy: closeBy.map(photographRecord).filter((item) => item != null),
      restOfCity: rest.map(photographRecord).filter((item) => item != null),
    },
  }
}
