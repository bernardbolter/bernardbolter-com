export function artworkIdFromStop(stop: unknown): number | null {
  if (!stop || typeof stop !== 'object') return null
  const artwork = (stop as { artwork?: unknown }).artwork
  if (typeof artwork === 'number' && Number.isFinite(artwork)) return artwork
  if (artwork && typeof artwork === 'object' && 'id' in artwork) {
    const id = (artwork as { id?: unknown }).id
    if (typeof id === 'number' && Number.isFinite(id)) return id
  }
  return null
}

export function duplicateStopArtworkIds(stops: unknown): number[] {
  if (!Array.isArray(stops)) return []
  const seen = new Set<number>()
  const duplicates = new Set<number>()
  for (const stop of stops) {
    const id = artworkIdFromStop(stop)
    if (id == null) continue
    if (seen.has(id)) duplicates.add(id)
    seen.add(id)
  }
  return [...duplicates]
}

export type StopMissing = {
  pin: boolean
  photograph: boolean
  photographYear: boolean
  tourText: boolean
  dates: boolean
}

export function missingStopParts(input: {
  paintingLat?: number | null
  paintingLng?: number | null
  photoId?: number | null
  photoLat?: number | null
  photoLng?: number | null
  photoYear?: string | null
  photoYearNumber?: number | null
  tourStopCopy?: unknown
  dateCount?: number | null
}): StopMissing {
  const photoPin =
    typeof input.photoLat === 'number' &&
    Number.isFinite(input.photoLat) &&
    typeof input.photoLng === 'number' &&
    Number.isFinite(input.photoLng)
  const paintingPin =
    typeof input.paintingLat === 'number' &&
    Number.isFinite(input.paintingLat) &&
    typeof input.paintingLng === 'number' &&
    Number.isFinite(input.paintingLng)
  const year =
    (typeof input.photoYear === 'string' && input.photoYear.trim() !== '') ||
    (typeof input.photoYearNumber === 'number' && Number.isFinite(input.photoYearNumber))
  const tourText = hasTourText(input.tourStopCopy)
  return {
    pin: !(photoPin || paintingPin),
    photograph: input.photoId == null,
    photographYear: input.photoId == null || !year,
    tourText: !tourText,
    dates: !(typeof input.dateCount === 'number' && input.dateCount > 0),
  }
}

export function missingStopLabels(missing: StopMissing): string[] {
  const labels: string[] = []
  if (missing.pin) labels.push('pin')
  if (missing.photograph) labels.push('linked photograph')
  if (missing.photographYear) labels.push('photograph year')
  if (missing.tourText) labels.push('tour text')
  if (missing.dates) labels.push('dates')
  return labels
}

function hasTourText(value: unknown): boolean {
  if (typeof value === 'string') return value.trim() !== ''
  if (!value || typeof value !== 'object') return false
  const root = (value as { root?: { children?: unknown } }).root
  if (!root || !Array.isArray(root.children)) return false
  return root.children.some((child) => lexicalHasText(child))
}

function lexicalHasText(node: unknown): boolean {
  if (!node || typeof node !== 'object') return false
  const record = node as { text?: unknown; children?: unknown }
  if (typeof record.text === 'string' && record.text.trim() !== '') return true
  return Array.isArray(record.children) && record.children.some((child) => lexicalHasText(child))
}
