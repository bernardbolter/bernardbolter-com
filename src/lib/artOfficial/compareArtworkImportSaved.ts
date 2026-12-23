function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function getPath(doc: unknown, path: string): unknown {
  if (!path) return doc
  let cursor: unknown = doc
  for (const segment of path.split('.').filter(Boolean)) {
    if (!isPlainObject(cursor) && !Array.isArray(cursor)) return undefined
    if (Array.isArray(cursor)) {
      const index = Number(segment)
      cursor = Number.isInteger(index) ? cursor[index] : undefined
      continue
    }
    cursor = cursor[segment]
  }
  return cursor
}

function relationshipArrived(sent: unknown, saved: unknown): boolean {
  if (saved == null || saved === '') return false
  if (typeof sent === 'number' || typeof sent === 'string') return true
  if (isPlainObject(sent) && 'id' in sent) return true
  if (Array.isArray(sent)) return Array.isArray(saved) ? saved.length > 0 || sent.length === 0 : saved != null
  return saved != null
}

function valuesArrived(sent: unknown, saved: unknown): boolean {
  if (sent === undefined) return true
  if (sent === null) return saved == null
  if (Array.isArray(sent)) {
    if (!Array.isArray(saved)) return false
    if (sent.length === 0) return saved.length === 0
    return saved.length > 0
  }
  if (isPlainObject(sent)) {
    if (saved == null) return false
    if (!isPlainObject(saved) && typeof saved !== 'number' && typeof saved !== 'string') {
      return false
    }
    if (!isPlainObject(saved)) return true
    return Object.entries(sent).every(([key, value]) =>
      valuesArrived(value, saved[key]),
    )
  }
  if (typeof sent === 'string') {
    if (typeof saved === 'string') return saved.length > 0 || sent.length === 0
    if (isPlainObject(saved)) return true
    return saved != null && saved !== ''
  }
  return saved !== undefined && saved !== null
}

function collectSentPaths(
  fields: Record<string, unknown>,
  prefix = '',
): Array<{ path: string; value: unknown }> {
  const out: Array<{ path: string; value: unknown }> = []
  for (const [key, value] of Object.entries(fields)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (key.includes('.') && !prefix) {
      out.push({ path: key, value })
      continue
    }
    if (isPlainObject(value) && !('en' in value || 'de' in value) && !('root' in value)) {
      const nested = collectSentPaths(value, path)
      if (nested.length > 0) {
        out.push(...nested)
        continue
      }
    }
    out.push({ path, value })
  }
  return out
}

/**
 * After an artwork import, any sent field that is missing on the saved record
 * is a failure — Payload dropping an unknown key must not look like success.
 */
export function missingArtworkImportFields(
  sent: Record<string, unknown>,
  saved: Record<string, unknown>,
): string[] {
  const missing: string[] = []
  for (const { path, value } of collectSentPaths(sent)) {
    if (path === 'reasoningStatus') continue
    const arrived = getPath(saved, path)
    const looksRelational =
      path === 'series' ||
      path.endsWith('Tags') ||
      path === 'artHistoricalReferences' ||
      path.endsWith('Image') ||
      path.endsWith('.photo') ||
      path.endsWith('Type')
    const ok = looksRelational
      ? relationshipArrived(value, arrived)
      : valuesArrived(value, arrived)
    if (!ok) missing.push(path)
  }
  return missing
}
