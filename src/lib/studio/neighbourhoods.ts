import type { Payload } from 'payload'

import type { User } from '@/payload-types'

import { parseGeoJsonBoundary, pointInBoundary, validateGeoJsonBoundary } from '@/lib/sourcePhotos/geo'
import { relationId } from '@/lib/sourcePhotos/fits'

type NeighbourhoodBoundaryJson =
  | { [k: string]: unknown }
  | unknown[]
  | string
  | number
  | boolean
  | null

export async function listStudioNeighbourhoods(payload: Payload, user: User) {
  return payload.find({
    collection: 'neighbourhoods',
    sort: 'name',
    limit: 200,
    depth: 0,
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
  city?: string
  intro?: string
  published?: boolean
  video?: number | null
  boundaryText?: string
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
  if (input.city !== undefined) data.city = input.city
  if (input.intro !== undefined) data.intro = input.intro
  if (input.published !== undefined) data.published = input.published
  if (input.video !== undefined) data.video = input.video
  if (boundary !== undefined) data.boundary = boundary

  if (id == null) {
    const name = typeof data.name === 'string' ? data.name.trim() : ''
    const city = typeof data.city === 'string' ? data.city : ''
    if (!name || !city) throw new Error('Name and city are required.')
    const slug =
      typeof data.slug === 'string' && data.slug.trim()
        ? data.slug.trim()
        : name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    return payload.create({
      collection: 'neighbourhoods',
      data: {
        name,
        slug,
        city: city as 'berlin',
        intro: typeof data.intro === 'string' ? data.intro : undefined,
        published: Boolean(data.published),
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

function artworkPoint(artwork: {
  lat?: number | null
  lng?: number | null
  ach?: { mapAndTour?: { lat?: number | null; lng?: number | null } | null } | null
  locationCreated?: { lat?: number | null; lng?: number | null } | null
}): { lat: number; lng: number } | null {
  const candidates = [
    { lat: artwork.ach?.mapAndTour?.lat, lng: artwork.ach?.mapAndTour?.lng },
    { lat: artwork.locationCreated?.lat, lng: artwork.locationCreated?.lng },
    { lat: artwork.lat, lng: artwork.lng },
  ]
  for (const point of candidates) {
    if (typeof point.lat === 'number' && typeof point.lng === 'number') {
      return { lat: point.lat, lng: point.lng }
    }
  }
  return null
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
  const paintings = await payload.find({
    collection: 'artworks',
    limit: 1000,
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })

  let photoCount = 0
  for (const photo of photos.docs) {
    if (typeof photo.objectLat === 'number' && typeof photo.objectLng === 'number') {
      if (pointInBoundary(photo.objectLat, photo.objectLng, boundary)) photoCount += 1
    }
  }

  let paintingCount = 0
  for (const artwork of paintings.docs) {
    const point = artworkPoint(artwork as never)
    if (point && pointInBoundary(point.lat, point.lng, boundary)) paintingCount += 1
  }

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
        { neighbourhood: { exists: false } },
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
    if (relationId(photo.neighbourhood) != null) continue
    if (typeof photo.objectLat !== 'number' || typeof photo.objectLng !== 'number') continue
    if (!pointInBoundary(photo.objectLat, photo.objectLng, neighbourhood.boundary)) continue
    await payload.update({
      collection: 'source-photos',
      id: photo.id,
      data: {
        objectLat: photo.objectLat,
        objectLng: photo.objectLng,
      },
      overrideAccess: true,
      user,
    })
    updated += 1
  }
  return { updated }
}
