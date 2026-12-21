import type { Payload } from 'payload'

import type { Neighbourhood, User } from '@/payload-types'

import { NEIGHBOURHOOD_LEVEL_VALUES } from '@/fields/sourcePhotoShared'
import { cityRelationId } from '@/lib/sourcePhotos/cityRelation'
import { neighbourIdsForCity, parseGeoJsonBoundary } from '@/lib/sourcePhotos/geo'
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

async function resolveCityId(payload: Payload, city: string | number): Promise<number> {
  if (typeof city === 'number' && Number.isFinite(city)) return city
  const asNumber = Number(city)
  if (Number.isFinite(asNumber) && String(asNumber) === String(city)) return asNumber
  const found = await payload.find({
    collection: 'neighbourhoods',
    where: {
      and: [{ slug: { equals: String(city) } }, { level: { equals: 'city' } }],
    },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const id = found.docs[0]?.id
  if (id == null) throw new Error('Unknown city.')
  return id
}

export async function applyNeighbourhoodBulk(
  payload: Payload,
  user: User,
  args: {
    geojson: unknown
    nameProperty: string
    level: string
    city: string | number
    parent?: number | null
  },
) {
  const cityId = await resolveCityId(payload, args.city)
  if (!NEIGHBOURHOOD_LEVEL_VALUES.includes(args.level as (typeof NEIGHBOURHOOD_LEVEL_VALUES)[number])) {
    throw new Error('Unknown level.')
  }
  const existing = await payload.find({
    collection: 'neighbourhoods',
    where: { city: { equals: cityId } },
    limit: 2000,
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
      city: cityId,
      level: args.level as 'neighbourhood',
      parent: args.parent ?? null,
      boundary: feature.geometry as Neighbourhood['boundary'],
      published: false,
      releaseState: 'researching' as const,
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
        data,
        locale: 'en',
        overrideAccess: false,
        user,
      })
      created += 1
    }
  }
  return { created, updated, preview }
}

export async function recomputeNeighboursForCity(
  payload: Payload,
  user: User,
  city: string | number,
) {
  const cityId = await resolveCityId(payload, city)
  const found = await payload.find({
    collection: 'neighbourhoods',
    where: {
      and: [{ city: { equals: cityId } }, { hidden: { not_equals: true } }],
    },
    limit: 2000,
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  const hidden = await payload.find({
    collection: 'neighbourhoods',
    where: {
      and: [{ city: { equals: cityId } }, { hidden: { equals: true } }],
    },
    limit: 2000,
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  const pool = found.docs.map((doc) => ({
    id: doc.id,
    city: cityRelationId(doc.city) ?? cityId,
    level: doc.level,
    boundary: doc.boundary,
  }))
  const started = Date.now()
  const computed = neighbourIdsForCity(pool, cityId)
  const db = payload.db as {
    pool?: {
      query: (text: string, values?: unknown[]) => Promise<unknown>
    }
  }
  const sql = db.pool
  let updated = 0
  for (const doc of found.docs) {
    const neighbours = computed.get(doc.id) ?? []
    if (sql) {
      await sql.query(`DELETE FROM neighbourhoods_rels WHERE parent_id = $1 AND path = 'neighbours'`, [
        doc.id,
      ])
      for (let i = 0; i < neighbours.length; i++) {
        await sql.query(
          `INSERT INTO neighbourhoods_rels ("order", parent_id, path, neighbourhoods_id)
           VALUES ($1, $2, 'neighbours', $3)`,
          [i + 1, doc.id, neighbours[i]],
        )
      }
    } else {
      await payload.update({
        collection: 'neighbourhoods',
        id: doc.id,
        data: { neighbours },
        overrideAccess: false,
        user,
        context: { skipNeighbourhoodHooks: true },
      })
    }
    updated += 1
  }
  for (const doc of hidden.docs) {
    if (sql) {
      await sql.query(`DELETE FROM neighbourhoods_rels WHERE parent_id = $1 AND path = 'neighbours'`, [
        doc.id,
      ])
    } else {
      await payload.update({
        collection: 'neighbourhoods',
        id: doc.id,
        data: { neighbours: [] },
        overrideAccess: false,
        user,
        context: { skipNeighbourhoodHooks: true },
      })
    }
  }
  const elapsedMs = Date.now() - started
  console.log(`[neighbours] city=${cityId} done ${updated} records in ${elapsedMs}ms`)
  return { updated, elapsedMs }
}
