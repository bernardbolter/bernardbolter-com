/** Remake version localIds are `v1`…`vN` (no zero-pad). Current = max N. */

export const REMAKE_LOCAL_ID_RE = /^v([1-9]\d*)$/

export type RemakeVersionLike = {
  localId?: string | null
  image?: number | { id?: number | null } | null
}

export function parseRemakeLocalId(localId: string | null | undefined): number | null {
  if (!localId || typeof localId !== 'string') return null
  const match = REMAKE_LOCAL_ID_RE.exec(localId.trim())
  if (!match) return null
  const n = Number(match[1])
  return Number.isFinite(n) ? n : null
}

export function mediaIdFromUpload(
  value: number | { id?: number | null } | null | undefined,
): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (value && typeof value === 'object' && typeof value.id === 'number') return value.id
  return null
}

/** Highest vN row, or null if none valid. Ties should not occur; first max wins. */
export function resolveCurrentRemakeVersion<T extends RemakeVersionLike>(
  versions: T[] | null | undefined,
): T | null {
  if (!Array.isArray(versions) || versions.length === 0) return null

  let best: T | null = null
  let bestN = -1
  for (const row of versions) {
    const n = parseRemakeLocalId(row?.localId)
    if (n == null) continue
    if (n > bestN) {
      bestN = n
      best = row
    }
  }
  return best
}

export function resolveCurrentRemakeImageId(
  versions: RemakeVersionLike[] | null | undefined,
): number | null {
  const current = resolveCurrentRemakeVersion(versions)
  if (!current) return null
  return mediaIdFromUpload(current.image)
}
