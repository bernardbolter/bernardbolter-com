import type { Payload } from 'payload'

import type { Neighbourhood, User } from '@/payload-types'

import { SOURCE_PHOTO_CITY_VALUES, NEIGHBOURHOOD_LEVEL_VALUES } from '@/fields/sourcePhotoShared'
import { neighbourIdsForRecord, parseGeoJsonBoundary } from '@/lib/sourcePhotos/geo'
import { slugifyStudioTitle } from '@/lib/studio/slugify'

export type BulkFeaturePreview = {
  name: string
  slug: string
  action: 'create' | 'update'
  existingId: number | null
}

function featureName(feature: Record<string, unknown>, property: string): string | null {
  const props = feature.properties
  if (!props || typeof props !== 'object') return null
  const value = (props as Record<string, unknown>)[property]
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

export function previewNeighbourhoodBulk(args: {
  geojson: unknown
  nameProperty: string
  existing: Array<{ id: number; slug: string }>
}): BulkFeaturePreview[] {
  const collection = args.geojson as { type?: string; features?: unknown[] }
  if (collection?.type !== 'FeatureCollection' || !Array.isArray(collection.features)) {
    throw new Error('Paste a GeoJSON FeatureCollection.')
  }
  return collection.features.map((raw, index) => {
    const feature = raw as Record<string, unknown>
    const name = featureName(feature, args.nameProperty)
    if (!name) throw new Error(`Feature ${index + 1} has no "${args.nameProperty}" property.`)
    if (!parseGeoJsonBoundary(feature.geometry)) {
      throw new Error(`Feature "${name}" is not a Polygon or MultiPolygon.`)
    }
    const slug = slugifyStudioTitle(name)
    const existing = args.existing.find((item) => item.slug === slug)
    return {
      name,
      slug,
      action: existing ? 'update' : 'create',
      existingId: existing?.id ?? null,
    }
  })
}

export async function applyNeighbourhoodBulk(
  payload: Payload,
  user: User,
  args: {
    geojson: unknown
    nameProperty: string
    level: string
    city: string
    parent?: number | null
  },
) {
  if (!SOURCE_PHOTO_CITY_VALUES.includes(args.city as (typeof SOURCE_PHOTO_CITY_VALUES)[number])) {
    throw new Error('Unknown city.')
  }
  if (!NEIGHBOURHOOD_LEVEL_VALUES.includes(args.level as (typeof NEIGHBOURHOOD_LEVEL_VALUES)[number])) {
    throw new Error('Unknown level.')
  }
  const existing = await payload.find({
    collection: 'neighbourhoods',
    limit: 1000,
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  const preview = previewNeighbourhoodBulk({
    geojson: args.geojson,
    nameProperty: args.nameProperty,
    existing: existing.docs.map((doc) => ({ id: doc.id, slug: doc.slug })),
  })
  const collection = args.geojson as { features: Array<Record<string, unknown>> }
  let created = 0
  let updated = 0
  for (let i = 0; i < preview.length; i++) {
    const item = preview[i]
    const feature = collection.features[i]
    const data = {
      name: item.name,
      slug: item.slug,
      city: args.city as 'berlin',
      level: args.level as 'neighbourhood',
      parent: args.parent ?? null,
      boundary: feature.geometry as Neighbourhood['boundary'],
    }
    if (item.existingId != null) {
      await payload.update({
        collection: 'neighbourhoods',
        id: item.existingId,
        data,
        locale: 'en',
        overrideAccess: false,
        user,
      })
      updated += 1
    } else {
      await payload.create({
        collection: 'neighbourhoods',
        data: { ...data, published: false },
        locale: 'en',
        overrideAccess: false,
        user,
      })
      created += 1
    }
  }
  return { created, updated, preview }
}

export async function recomputeNeighboursForCity(payload: Payload, user: User, city: string) {
  const found = await payload.find({
    collection: 'neighbourhoods',
    where: { city: { equals: city } },
    limit: 1000,
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  const pool = found.docs.map((doc) => ({
    id: doc.id,
    city: doc.city,
    level: doc.level,
    boundary: doc.boundary,
  }))
  const started = Date.now()
  let updated = 0
  for (const doc of found.docs) {
    const neighbours = neighbourIdsForRecord(
      { id: doc.id, city: doc.city, level: doc.level, boundary: doc.boundary },
      pool,
    )
    await payload.update({
      collection: 'neighbourhoods',
      id: doc.id,
      data: { neighbours },
      overrideAccess: false,
      user,
    })
    updated += 1
    console.log(
      `[neighbours] ${city} ${updated}/${found.docs.length} id=${doc.id} slug=${doc.slug} count=${neighbours.length} elapsed=${Date.now() - started}ms`,
    )
  }
  console.log(`[neighbours] ${city} done ${updated} records in ${Date.now() - started}ms`)
  return { updated }
}
