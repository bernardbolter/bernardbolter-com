import { getPayload } from 'payload'
import config from '@payload-config'

import { formatPhotoYearText } from '@/lib/sourcePhotos/dates'
import { cityRelationId, cityRelationSlug } from '@/lib/sourcePhotos/cityRelation'
import { relationId } from '@/lib/sourcePhotos/fits'
import { groupPoolPhotos, type PoolPhoto } from '@/lib/sourcePhotos/pool'
import { sourcePhotoWebImageUrl } from '@/lib/sourcePhotos/webDerivatives'
import { derivativePublicUrl, imageBasenameFromUrlOrKey } from '@/lib/media/artworkR2Images'
import type { Media, Neighbourhood, SourcePhoto, Subject } from '@/payload-types'

export const dynamic = 'force-dynamic'

function parseNear(value: string | null): { lat: number; lng: number } | null {
  if (!value) return null
  const [latRaw, lngRaw] = value.split(',')
  const lat = Number(latRaw)
  const lng = Number(lngRaw)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  return { lat, lng }
}

function webSizes(photo: SourcePhoto) {
  const media = photo.webImage && typeof photo.webImage === 'object' ? (photo.webImage as Media) : null
  const url = sourcePhotoWebImageUrl(media)
  const base = imageBasenameFromUrlOrKey(url) || `source-photo-${photo.id}-web`
  return {
    url,
    w400: url ? derivativePublicUrl(base, '400w') : null,
    w800: url ? derivativePublicUrl(base, '800w') : null,
    w1200: url ? derivativePublicUrl(base, '1200w') : null,
  }
}

function depictsLabels(photo: SourcePhoto): string[] {
  if (!Array.isArray(photo.depicts)) return []
  return photo.depicts
    .map((item) => {
      if (item && typeof item === 'object') {
        const subject = item as Subject
        return typeof subject.label === 'string' ? subject.label : subject.wikidataId
      }
      return null
    })
    .filter((label): label is string => Boolean(label))
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const near = parseNear(url.searchParams.get('near'))
  const neighbourhoodSlug = url.searchParams.get('neighbourhood')
  const city = url.searchParams.get('city')
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit') ?? 40) || 40, 1), 100)

  if (!near && !neighbourhoodSlug) {
    return Response.json({ error: 'Provide near=lat,lng or neighbourhood=slug.' }, { status: 400 })
  }

  const payload = await getPayload({ config })
  let cityId: number | null = city && /^\d+$/.test(city) ? Number(city) : null
  if (city && cityId == null) {
    const cityDoc = await payload.find({
      collection: 'neighbourhoods',
      where: {
        and: [{ slug: { equals: city } }, { level: { equals: 'city' } }],
      },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    cityId = cityDoc.docs[0]?.id ?? null
  }
  const neighbourhoods = await payload.find({
    collection: 'neighbourhoods',
    where: cityId
      ? { and: [{ city: { equals: cityId } }, { hidden: { not_equals: true } }] }
      : { hidden: { not_equals: true } },
    limit: 2000,
    pagination: false,
    depth: 1,
    locale: 'en',
    overrideAccess: true,
  })

  let originNeighbourhood =
    neighbourhoodSlug != null
      ? neighbourhoods.docs.find(
          (doc) =>
            doc.slug === neighbourhoodSlug &&
            doc.level !== 'city' &&
            (cityId == null || cityRelationId(doc.city) === cityId || doc.id === cityId),
        )
      : undefined

  if (!originNeighbourhood && near) {
    const { findSmallestContainingBoundaryId } = await import('@/lib/sourcePhotos/geo')
    const matchId = findSmallestContainingBoundaryId(
      near.lat,
      near.lng,
      neighbourhoods.docs.map((doc) => ({
        id: doc.id,
        boundary: doc.boundary,
        city: cityRelationId(doc.city),
        level: doc.level,
      })),
      cityId,
    )
    originNeighbourhood = neighbourhoods.docs.find((doc) => doc.id === matchId)
  }

  const photos = await payload.find({
    collection: 'source-photos',
    where: {
      and: [
        { published: { equals: true } },
        { use: { equals: 'paintable' } },
        { status: { in: ['available', 'open-for-repainting'] } },
        { sourceType: { not_equals: 'client' } },
        ...(cityId ? [{ city: { equals: cityId } }] : []),
      ],
    },
    limit: 500,
    pagination: false,
    depth: 1,
    locale: 'en',
    overrideAccess: true,
  })

  const poolPhotos: Array<PoolPhoto & { neighbourhoodId: number | null }> = photos.docs.map((photo) => ({
    id: photo.id,
    title: typeof photo.title === 'string' ? photo.title : `Photo ${photo.id}`,
    year: formatPhotoYearText(photo),
    webImage: webSizes(photo),
    fitsA4: Boolean(photo.fitsA4),
    fitsA3: Boolean(photo.fitsA3),
    status: photo.status ?? 'available',
    depicts: depictsLabels(photo),
    neighbourhoodId: relationId(photo.neighbourhood),
  }))

  const groups = groupPoolPhotos({
    photos: poolPhotos,
    neighbourhoods: neighbourhoods.docs.map((doc) => {
      const neighbourhood = doc as Neighbourhood
      const neighbourIds = Array.isArray(neighbourhood.neighbours)
        ? neighbourhood.neighbours
            .map((item) => relationId(item))
            .filter((id): id is number => id != null)
        : []
      return {
        id: neighbourhood.id,
        slug: neighbourhood.slug,
        name: typeof neighbourhood.name === 'string' ? neighbourhood.name : neighbourhood.slug,
        city: cityRelationSlug(neighbourhood.city) ?? String(cityRelationId(neighbourhood.city) ?? ''),
        centroidLat: neighbourhood.centroidLat ?? null,
        centroidLng: neighbourhood.centroidLng ?? null,
        neighbourIds,
      }
    }),
    originNeighbourhoodId: originNeighbourhood?.id ?? null,
    originPoint: near,
    city: city ?? cityRelationSlug(originNeighbourhood?.city) ?? null,
    limit,
  })

  return Response.json({ groups })
}
