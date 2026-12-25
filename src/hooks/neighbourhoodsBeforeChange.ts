import type {
  CollectionAfterChangeHook,
  CollectionBeforeChangeHook,
  CollectionBeforeValidateHook,
} from 'payload'

import { cityRelationId } from '@/lib/sourcePhotos/cityRelation'
import { slugUniqueInCity } from '@/lib/sourcePhotos/neighbourhoodAssign'
import { boundaryCentroid, validateGeoJsonBoundary } from '@/lib/sourcePhotos/geo'
import { simplifySharedOutlines } from '@/lib/sourcePhotos/outline'

function slugify(input: string): string {
  return input
    .toString()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

function nameSeed(name: unknown): string {
  if (typeof name === 'string') return name
  if (name && typeof name === 'object') {
    const values = Object.values(name as Record<string, unknown>)
    const first = values.find((v) => typeof v === 'string' && v.trim())
    if (typeof first === 'string') return first
  }
  return ''
}

export const neighbourhoodsValidateBoundary: CollectionBeforeValidateHook = ({ data, context }) => {
  if (context?.skipNeighbourhoodHooks) return data
  if (!data) return data
  const result = validateGeoJsonBoundary(data.boundary)
  if (result !== true) {
    throw new Error(result)
  }
  return data
}

export const neighbourhoodsBeforeChange: CollectionBeforeChangeHook = async ({
  data,
  operation,
  originalDoc,
  req,
  context,
}) => {
  if (!data) return data
  if (context?.skipNeighbourhoodHooks) return data

  if (operation === 'create') {
    if (!data.slug || !String(data.slug).trim()) {
      data.slug = slugify(nameSeed(data.name) || 'neighbourhood')
    } else {
      data.slug = slugify(String(data.slug))
    }
  } else if (originalDoc?.slug) {
    data.slug = originalDoc.slug
  }

  const level = (data.level !== undefined ? data.level : originalDoc?.level) as string | undefined
  const cityId =
    cityRelationId(data.city !== undefined ? data.city : originalDoc?.city) ??
    (level === 'city' && typeof originalDoc?.id === 'number' ? originalDoc.id : null)

  if (level === 'city' && cityId != null) {
    data.city = cityId
  }

  if (typeof data.slug === 'string' && cityId != null && req?.payload) {
    const found = await req.payload.find({
      collection: 'neighbourhoods',
      depth: 0,
      limit: 2000,
      pagination: false,
      overrideAccess: true,
      req,
    })
    const unique = slugUniqueInCity(
      data.slug,
      cityId,
      found.docs.map((doc) => ({
        id: doc.id,
        slug: doc.slug,
        cityId: cityRelationId(doc.city) ?? (doc.level === 'city' ? doc.id : null),
      })),
      typeof originalDoc?.id === 'number' ? originalDoc.id : null,
    )
    if (!unique) {
      throw new Error(`Slug "${data.slug}" is already used in this city.`)
    }
  }

  const boundary = data.boundary !== undefined ? data.boundary : originalDoc?.boundary
  const centroid = boundaryCentroid(boundary)
  if (centroid) {
    data.centroidLat = centroid.lat
    data.centroidLng = centroid.lng
  }
  return data
}

export const neighbourhoodsAfterChange: CollectionAfterChangeHook = async ({
  doc,
  previousDoc,
  req,
  context,
}) => {
  if (context?.skipNeighbourhoodHooks) return doc
  if (!req?.payload) return doc
  const boundaryChanged =
    JSON.stringify(doc.boundary ?? null) !== JSON.stringify(previousDoc?.boundary ?? null)
  if (!boundaryChanged && doc.outline) return doc

  const cityId =
    cityRelationId(doc.city) ?? (doc.level === 'city' && typeof doc.id === 'number' ? doc.id : null)
  if (cityId == null) return doc

  const found = await req.payload.find({
    collection: 'neighbourhoods',
    where: {
      or: [{ id: { equals: cityId } }, { city: { equals: cityId } }],
    },
    limit: 2000,
    pagination: false,
    depth: 0,
    overrideAccess: true,
    req,
  })
  const outlines = simplifySharedOutlines(
    found.docs.map((item) => ({ id: item.id, boundary: item.boundary })),
  )
  for (const item of found.docs) {
    const outline = outlines.get(item.id) ?? null
    if (JSON.stringify(item.outline ?? null) === JSON.stringify(outline)) continue
    await req.payload.update({
      collection: 'neighbourhoods',
      id: item.id,
      data: { outline },
      overrideAccess: true,
      req,
      context: { skipNeighbourhoodHooks: true },
    })
  }
  return doc
}
