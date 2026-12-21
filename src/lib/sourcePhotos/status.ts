export type PhotoHoldState = 'none' | 'held' | 'commissioned'
export type PhotoStatus =
  | 'available'
  | 'held'
  | 'commissioned'
  | 'painted'
  | 'open-for-repainting'

export type LinkedArtworkForStatus = {
  id: number
  title?: string | null
  slug?: string | null
  year?: number | null
  thumbnail?: string | null
  role: 'main' | 'secondary' | 'reference'
  revisitedSubjectAvailable?: boolean | null
}

export type StatusComputation = {
  status: PhotoStatus
  reason: string
}

function holdDate(until: unknown): Date | null {
  if (until == null || until === '') return null
  const date = until instanceof Date ? until : new Date(String(until))
  if (Number.isNaN(date.getTime())) return null
  return date
}

function holdIsActive(until: unknown, now: Date): boolean {
  const date = holdDate(until)
  if (!date) return true
  return date.getTime() >= now.getTime()
}

function holdUntilLabel(until: unknown): string | null {
  const date = holdDate(until)
  if (!date) return null
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function paintingLabel(artwork: LinkedArtworkForStatus): string {
  const title = typeof artwork.title === 'string' && artwork.title.trim() ? artwork.title.trim() : null
  const name = title ?? `Painting ${artwork.id}`
  if (artwork.year == null) return name
  const year = String(artwork.year)
  if (name.includes(year)) return name
  return `${name} ${year}`
}

/**
 * Status precedence:
 * commissioned hold → held (until empty or future) → open-for-repainting → painted → available.
 */
export function computeSourcePhotoStatus(args: {
  holdState?: string | null
  holdUntil?: unknown
  linked: LinkedArtworkForStatus[]
  now?: Date
}): StatusComputation {
  const now = args.now ?? new Date()
  const holdState = args.holdState ?? 'none'

  if (holdState === 'commissioned') {
    return { status: 'commissioned', reason: 'commissioned — hold' }
  }
  if (holdState === 'held' && holdIsActive(args.holdUntil, now)) {
    const until = holdUntilLabel(args.holdUntil)
    return { status: 'held', reason: until ? `held until ${until}` : 'held until further notice' }
  }

  const mains = args.linked.filter((item) => item.role === 'main')
  const revisited = mains.find((item) => item.revisitedSubjectAvailable === true)
  if (revisited) {
    return {
      status: 'open-for-repainting',
      reason: `open for repainting — ${paintingLabel(revisited)}`,
    }
  }
  if (mains.length > 0) {
    return { status: 'painted', reason: `painted — ${paintingLabel(mains[0])}` }
  }
  return { status: 'available', reason: 'available' }
}
