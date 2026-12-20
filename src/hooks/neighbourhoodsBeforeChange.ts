import type { CollectionBeforeChangeHook, CollectionBeforeValidateHook } from 'payload'

import { validateGeoJsonBoundary } from '@/lib/sourcePhotos/geo'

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

export const neighbourhoodsValidateBoundary: CollectionBeforeValidateHook = ({ data }) => {
  if (!data) return data
  const result = validateGeoJsonBoundary(data.boundary)
  if (result !== true) {
    throw new Error(result)
  }
  return data
}

export const neighbourhoodsBeforeChange: CollectionBeforeChangeHook = ({
  data,
  operation,
  originalDoc,
}) => {
  if (!data) return data
  if (operation === 'create') {
    if (!data.slug || !String(data.slug).trim()) {
      data.slug = slugify(nameSeed(data.name) || 'neighbourhood')
    } else {
      data.slug = slugify(String(data.slug))
    }
    return data
  }
  if (originalDoc?.slug) {
    data.slug = originalDoc.slug
  }
  return data
}
