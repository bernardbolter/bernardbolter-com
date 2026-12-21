import { relationId } from '@/lib/sourcePhotos/fits'

export type CityRelation =
  | number
  | {
      id: number
      slug?: string | null
      name?: string | null
      centreLat?: number | null
      centreLng?: number | null
      defaultZoom?: number | null
      attribution?: string | null
      primaryLevel?: string | null
    }
  | null
  | undefined

export function cityRelationId(value: unknown): number | null {
  return relationId(value)
}

export function cityRelationSlug(value: unknown): string | null {
  if (!value || typeof value !== 'object') return null
  const slug = (value as { slug?: unknown }).slug
  return typeof slug === 'string' && slug.trim() ? slug : null
}

export function cityRelationName(value: unknown): string | null {
  if (!value || typeof value !== 'object') return null
  const name = (value as { name?: unknown }).name
  return typeof name === 'string' && name.trim() ? name : cityRelationSlug(value)
}

export function cityKeysMatch(a: unknown, b: unknown): boolean {
  if (a == null || b == null) return false
  if (a === b) return true
  const idA = cityRelationId(a)
  const idB = cityRelationId(b)
  if (idA != null && idB != null) return idA === idB
  const slugA = typeof a === 'string' ? a : cityRelationSlug(a)
  const slugB = typeof b === 'string' ? b : cityRelationSlug(b)
  return Boolean(slugA && slugB && slugA === slugB)
}
