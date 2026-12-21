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

function holdIsActive(until: unknown, now: Date): boolean {
  if (until == null || until === '') return true
  const date = until instanceof Date ? until : new Date(String(until))
  if (Number.isNaN(date.getTime())) return true
  return date.getTime() >= now.getTime()
}

function paintingLabel(artwork: LinkedArtworkForStatus): string {
  const title = typeof artwork.title === 'string' && artwork.title.trim() ? artwork.title.trim() : null
  return title ?? `Painting ${artwork.id}`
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
    return { status: 'held', reason: 'held — hold' }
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
