import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'
import config from '@payload-config'

import { attachPublicSessionRefs } from '@/lib/artist/attachPublicSessionRefs'
import { withDbUnavailableFallback } from '@/lib/payload/buildSafeDb'
import type { Artist, Event } from '@/payload-types'

async function fetchStatementPageArtist(): Promise<Artist | null> {
  const payload = await getPayload({ config })
  const result = await payload.find({
    collection: 'artists',
    locale: 'en',
    limit: 1,
    depth: 3,
    overrideAccess: false,
  })
  const raw = result.docs[0] ?? null
  return raw ? attachPublicSessionRefs(raw) : null
}

const getCachedStatementPageArtist = unstable_cache(
  fetchStatementPageArtist,
  ['artist-statement-page'],
  { revalidate: 3600, tags: ['artists', 'statement', 'sessions'] },
)

/** Artist row with statement works + public session refs (ISR-safe). */
export async function getStatementPageArtist(): Promise<Artist | null> {
  if (process.env.NODE_ENV === 'development') {
    return withDbUnavailableFallback(fetchStatementPageArtist, null)
  }
  return withDbUnavailableFallback(getCachedStatementPageArtist, null)
}

function readEvent(entry: number | Event | null | undefined): Event | null {
  if (!entry || typeof entry !== 'object') return null
  return entry
}

async function fetchStatementAboutEvent(eventId: number): Promise<Event | null> {
  const payload = await getPayload({ config })
  try {
    const event = await payload.findByID({
      collection: 'events',
      id: eventId,
      locale: 'en',
      depth: 2,
      overrideAccess: false,
    })
    return event ?? null
  } catch {
    return null
  }
}

/** Fetch a single event with populated artworks for statement JSON-LD about block. */
export async function getStatementAboutEvent(eventId: number): Promise<Event | null> {
  if (!Number.isFinite(eventId)) return null
  if (process.env.NODE_ENV === 'development') {
    return fetchStatementAboutEvent(eventId)
  }
  return unstable_cache(
    () => fetchStatementAboutEvent(eventId),
    ['statement-about-event', String(eventId)],
    { revalidate: 3600, tags: ['events', `event-id-${eventId}`] },
  )()
}

export async function getStatementAboutEventFromArtist(artist: Artist): Promise<Event | null> {
  const counts = new Map<number, number>()

  for (const entry of artist.statementRelatedWorks ?? []) {
    const artwork = entry.artwork
    if (!artwork || typeof artwork !== 'object') continue

    for (const eventEntry of artwork.events?.docs ?? []) {
      const event = readEvent(eventEntry)
      if (!event) continue
      counts.set(event.id, (counts.get(event.id) ?? 0) + 1)
    }
  }

  let bestId: number | null = null
  let bestCount = 0
  for (const [id, count] of counts) {
    if (count > bestCount) {
      bestId = id
      bestCount = count
    }
  }

  if (bestId === null) return null
  return getStatementAboutEvent(bestId)
}
