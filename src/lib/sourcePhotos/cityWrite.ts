import { cityRelationId } from '@/lib/sourcePhotos/cityRelation'

export type CityWriteValue = number | string | { id?: unknown; slug?: unknown } | null | undefined

export type ParsedCityWrite =
  | { kind: 'empty' }
  | { kind: 'id'; id: number }
  | { kind: 'slug'; slug: string }
  | { kind: 'invalid'; value: unknown }

export function parseCityWrite(value: unknown): ParsedCityWrite {
  if (value == null || value === '') return { kind: 'empty' }
  const id = cityRelationId(value)
  if (id != null) return { kind: 'id', id }
  if (typeof value === 'number' && Number.isFinite(value)) return { kind: 'id', id: value }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return { kind: 'empty' }
    if (/^\d+$/.test(trimmed)) return { kind: 'id', id: Number(trimmed) }
    return { kind: 'slug', slug: trimmed }
  }
  if (typeof value === 'object' && value && 'slug' in value) {
    const slug = (value as { slug?: unknown }).slug
    if (typeof slug === 'string' && slug.trim()) return { kind: 'slug', slug: slug.trim() }
  }
  return { kind: 'invalid', value }
}

export function cityFormValue(
  city: unknown,
  cities: Array<{ id: number; slug: string }> = [],
): string {
  const parsed = parseCityWrite(city)
  if (parsed.kind === 'id') return String(parsed.id)
  if (parsed.kind === 'slug') {
    const match = cities.find((item) => item.slug === parsed.slug)
    return match ? String(match.id) : ''
  }
  return ''
}

export function cityWriteId(
  city: unknown,
  cities: Array<{ id: number; slug: string }> = [],
): number | null {
  const form = cityFormValue(city, cities)
  if (!form) return null
  const id = Number(form)
  return Number.isFinite(id) ? id : null
}
