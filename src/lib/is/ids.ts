export function relationId(value: unknown): string | null {
  if (value == null) return null
  if (typeof value === 'number' || typeof value === 'string') return String(value)
  if (typeof value === 'object' && 'id' in value && (value as { id: unknown }).id != null) {
    return String((value as { id: unknown }).id)
  }
  return null
}

export function relationIds(values: unknown): string[] {
  if (!Array.isArray(values)) return []
  return values.map(relationId).filter((id): id is string => Boolean(id))
}
