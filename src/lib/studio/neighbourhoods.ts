import type { Payload } from 'payload'

import type { User } from '@/payload-types'

import { cityRelationId, cityRelationName, cityRelationSlug } from '@/lib/sourcePhotos/cityRelation'
import { parseGeoJsonBoundary, pointInBoundary, validateGeoJsonBoundary } from '@/lib/sourcePhotos/geo'
import { relationId } from '@/lib/sourcePhotos/fits'
import { firstMainPhotoId, sourcePhotoLinksFromAch } from '@/lib/sourcePhotos/links'

type NeighbourhoodBoundaryJson =
  | { [k: string]: unknown }
  | unknown[]
  | string
  | number
  | boolean
  | null

export async function listStudioCities(payload: Payload, user: User) {
  return payload.find({
    collection: 'neighbourhoods',
    where: { level: { equals: 'city' } },
    sort: 'name',
    limit: 100,
    depth: 0,
    locale: 'en',
    overrideAccess: false,
    user,
  })
}

const visibleNeighbourhoods = { hidden: { not_equals: true } }

export async function listStudioNeighbourhoods(payload: Payload, user: User, cityId?: number) {
  return payload.find({
    collection: 'neighbourhoods',
    where: cityId
      ? { and: [{ city: { equals: cityId } }, visibleNeighbourhoods] }
      : visibleNeighbourhoods,
    sort: 'name',
    limit: 2000,
    depth: 1,
    locale: 'en',
    overrideAccess: false,
    user,
  })
}

export async function getStudioNeighbourhood(payload: Payload, user: User, id: number) {
  return payload.findByID({
    collection: 'neighbourhoods',
    id,
    depth: 1,
    locale: 'en',
    overrideAccess: false,
    user,
  })
}

export type NeighbourhoodWrite = {
  name?: string
  slug?: string
  city?: number | string
  intro?: string
  published?: boolean
  video?: number | null
  boundaryText?: string
  aliases?: string[]
  releaseState?: 'researching' | 'ready' | 'released'
  level?: 'neighbourhood' | 'district' | 'city'
}

export async function saveStudioNeighbourhood(
  payload: Payload,
  user: User,
  id: number | null,
  input: NeighbourhoodWrite,
) {
  let boundary: unknown = undefined
  if (input.boundaryText !== undefined) {
    const trimmed = input.boundaryText.trim()
    if (!trimmed) {
      boundary = null
    } else {
      try {
        boundary = JSON.parse(trimmed)
      } catch {
        throw new Error('Boundary must be valid JSON.')
      }
      const valid = validateGeoJsonBoundary(boundary)
      if (valid !== true) throw new Error(valid)
    }
  }

  const data: Record<string, unknown> = {}
  if (input.name !== undefined) data.name = input.name
  if (input.slug !== undefined) data.slug = input.slug
  if (input.city !== undefined) data.city = typeof input.city === 'string' ? Number(input.city) : input.city
  if (input.intro !== undefined) data.intro = input.intro
  if (input.published !== undefined) data.published = input.published
  if (input.video !== undefined) data.video = input.video
  if (input.releaseState !== undefined) data.releaseState = input.releaseState
  if (input.level !== undefined) data.level = input.level
  if (input.aliases !== undefined) {
    data.aliases = input.aliases.filter((alias) => alias.trim()).map((alias) => ({ alias: alias.trim() }))
  }
  if (boundary !== undefined) data.boundary = boundary

  if (id == null) {
    const name = typeof data.name === 'string' ? data.name.trim() : ''
    const city = typeof data.city === 'number' ? data.city : Number(data.city)
    if (!name || !Number.isFinite(city)) throw new Error('Name and city are required.')
    const slug =
      typeof data.slug === 'string' && data.slug.trim()
        ? data.slug.trim()
        : name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    return payload.create({
      collection: 'neighbourhoods',
      data: {
        name,
        slug,
        city,
        intro: typeof data.intro === 'string' ? data.intro : undefined,
        published: Boolean(data.published),
        releaseState: 'researching',
        boundary: (data.boundary ?? null) as NeighbourhoodBoundaryJson,
      },
      locale: 'en',
      overrideAccess: false,
      user,
    })
  }

  return payload.update({
    collection: 'neighbourhoods',
    id,
    data,
    locale: 'en',
    overrideAccess: false,
    user,
  })
}

export async function neighbourhoodStudioDetail(payload: Payload, neighbourhoodId: number) {
  const photos = await payload.find({
    collection: 'source-photos',
    where: { neighbourhood: { equals: neighbourhoodId } },
    limit: 1000,
    pagination: false,
    depth: 1,
    overrideAccess: true,
  })
  const photoIds = photos.docs.map((photo) => photo.id)
  const paintings = photoIds.length
    ? await payload.find({
        collection: 'artworks',
        where: { 'ach.sourcePhotoLinks.photo': { in: photoIds } },
        limit: 500,
        pagination: false,
        depth: 0,
        overrideAccess: true,
      })
    : { docs: [] }

  const paintingsThroughMain = paintings.docs.filter((artwork) => {
    const mainId = firstMainPhotoId(sourcePhotoLinksFromAch(artwork.ach))
    return mainId != null && photoIds.includes(mainId)
  })

  const byStatus: Record<string, typeof photos.docs> = {}
  for (const photo of photos.docs) {
    const status = typeof photo.status === 'string' ? photo.status : 'available'
    byStatus[status] = byStatus[status] ?? []
    byStatus[status].push(photo)
  }

  return {
    photos: photos.docs,
    photosByStatus: byStatus,
    paintings: paintingsThroughMain,
    counts: {
      photos: photos.docs.length,
      paintings: paintingsThroughMain.length,
    },
  }
}

export async function cityCoverage(payload: Payload, cityId: number) {
  const neighbourhoods = await payload.find({
    collection: 'neighbourhoods',
    where: {
      and: [{ city: { equals: cityId } }, { hidden: { not_equals: true } }],
    },
    limit: 2000,
    pagination: false,
    depth: 0,
    locale: 'en',
    overrideAccess: true,
  })
  const photos = await payload.find({
    collection: 'source-photos',
    where: { city: { equals: cityId } },
    limit: 2000,
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  const photoCount = new Map<number, number>()
  const statusCount = new Map<number, Record<string, number>>()
  for (const photo of photos.docs) {
    const nid = relationId(photo.neighbourhood)
    if (nid == null) continue
    photoCount.set(nid, (photoCount.get(nid) ?? 0) + 1)
    const status = typeof photo.status === 'string' ? photo.status : 'available'
    const bucket = statusCount.get(nid) ?? {}
    bucket[status] = (bucket[status] ?? 0) + 1
    statusCount.set(nid, bucket)
  }

  const paintings = await payload.find({
    collection: 'artworks',
    where: { 'ach.sourcePhotoLinks.photo': { exists: true } },
    limit: 1000,
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  const paintingCount = new Map<number, number>()
  const photoNeighbourhood = new Map<number, number>()
  for (const photo of photos.docs) {
    const nid = relationId(photo.neighbourhood)
    if (nid != null) photoNeighbourhood.set(photo.id, nid)
  }
  for (const artwork of paintings.docs) {
    const mainId = firstMainPhotoId(sourcePhotoLinksFromAch(artwork.ach))
    if (mainId == null) continue
    const nid = photoNeighbourhood.get(mainId)
    if (nid == null) continue
    paintingCount.set(nid, (paintingCount.get(nid) ?? 0) + 1)
  }

  return neighbourhoods.docs.map((doc) => ({
    id: doc.id,
    name: typeof doc.name === 'string' ? doc.name : doc.slug,
    slug: doc.slug,
    level: doc.level,
    parentId: relationId(doc.parent),
    releaseState: doc.releaseState ?? 'researching',
    published: Boolean(doc.published),
    boundary: doc.boundary,
    photoCount: photoCount.get(doc.id) ?? 0,
    paintingCount: paintingCount.get(doc.id) ?? 0,
    statusCounts: statusCount.get(doc.id) ?? {},
    aliases: Array.isArray(doc.aliases)
      ? doc.aliases
          .map((row) => (row && typeof row === 'object' && 'alias' in row ? String(row.alias) : ''))
          .filter(Boolean)
      : [],
  }))
}

export async function countInsideBoundary(payload: Payload, boundary: unknown) {
  if (!parseGeoJsonBoundary(boundary)) {
    return { photos: 0, paintings: 0 }
  }

  const photos = await payload.find({
    collection: 'source-photos',
    limit: 1000,
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })

  let photoCount = 0
  const insidePhotoIds: number[] = []
  for (const photo of photos.docs) {
    if (typeof photo.objectLat === 'number' && typeof photo.objectLng === 'number') {
      if (pointInBoundary(photo.objectLat, photo.objectLng, boundary)) {
        photoCount += 1
        insidePhotoIds.push(photo.id)
      }
    }
  }

  const paintings = insidePhotoIds.length
    ? await payload.find({
        collection: 'artworks',
        where: { 'ach.sourcePhotoLinks.photo': { in: insidePhotoIds } },
        limit: 500,
        pagination: false,
        depth: 0,
        overrideAccess: true,
      })
    : { docs: [] }

  const paintingCount = paintings.docs.filter((artwork) => {
    const mainId = firstMainPhotoId(sourcePhotoLinksFromAch(artwork.ach))
    return mainId != null && insidePhotoIds.includes(mainId)
  }).length

  return { photos: photoCount, paintings: paintingCount }
}

export async function reassignPhotosForNeighbourhood(payload: Payload, user: User, id: number) {
  const neighbourhood = await payload.findByID({
    collection: 'neighbourhoods',
    id,
    depth: 0,
    overrideAccess: true,
  })

  const photos = await payload.find({
    collection: 'source-photos',
    where: {
      and: [
        { neighbourhoodOverride: { not_equals: true } },
        { objectLat: { exists: true } },
        { objectLng: { exists: true } },
      ],
    },
    limit: 1000,
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })

  let updated = 0
  for (const photo of photos.docs) {
    if (photo.neighbourhoodOverride) continue
    if (typeof photo.objectLat !== 'number' || typeof photo.objectLng !== 'number') continue
    if (!pointInBoundary(photo.objectLat, photo.objectLng, neighbourhood.boundary)) continue
    await payload.update({
      collection: 'source-photos',
      id: photo.id,
      data: {
        objectLat: photo.objectLat,
        objectLng: photo.objectLng,
        neighbourhoodOverride: false,
      },
      overrideAccess: true,
      user,
    })
    updated += 1
  }
  return { updated }
}

export function serializeCityOption(doc: {
  id: number
  name?: unknown
  slug?: string | null
  centreLat?: number | null
  centreLng?: number | null
  defaultZoom?: number | null
  attribution?: string | null
}) {
  return {
    id: doc.id,
    name: typeof doc.name === 'string' ? doc.name : doc.slug ?? `City ${doc.id}`,
    slug: doc.slug ?? '',
    centreLat: doc.centreLat ?? null,
    centreLng: doc.centreLng ?? null,
    defaultZoom: doc.defaultZoom ?? null,
    attribution: doc.attribution ?? null,
  }
}

export { cityRelationId, cityRelationName, cityRelationSlug }
