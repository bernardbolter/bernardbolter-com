import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'
import config from '@payload-config'

import { withDbUnavailableFallback } from '@/lib/payload/buildSafeDb'
import {
  fetchPublicArtistPage,
  findStatementAboutEventId,
  STATEMENT_PAGE_SELECT,
} from '@/lib/payload/publicArtistPage'
import type { Artist, Artwork, Event } from '@/payload-types'

async function fetchStatementPageArtist(): Promise<Artist | null> {
  return fetchPublicArtistPage({
    select: STATEMENT_PAGE_SELECT,
    locale: 'en',
    attachSessions: true,
    hydrateArtworks: true,
  })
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

async function fetchStatementAboutEvent(eventId: number): Promise<Event | null> {
  const payload = await getPayload({ config })
  try {
    const event = await payload.findByID({
      collection: 'events',
      id: eventId,
      locale: 'en',
      depth: 0,
      overrideAccess: false,
      select: {
        title: true,
        startDate: true,
        yearStart: true,
        venueName: true,
        venueCity: true,
        venueCountry: true,
        venueWikidataUri: true,
        sameAs: true,
        descriptionShort: true,
        artworks: true,
      },
    })
    if (!event) return null

    const artworkIds = (event.artworks ?? [])
      .map((entry) => (typeof entry === 'number' ? entry : entry?.id))
      .filter((id): id is number => typeof id === 'number')
    if (!artworkIds.length) return event as Event

    const artworks = await payload.find({
      collection: 'artworks',
      where: { id: { in: artworkIds } },
      limit: artworkIds.length,
      depth: 0,
      overrideAccess: false,
      select: {
        slug: true,
        title: true,
        medium: true,
        measurementType: true,
        videoFile: true,
        videoUrl: true,
        videos: true,
      },
    })
    const byId = new Map(artworks.docs.map((doc) => [doc.id, doc as Artwork]))
    return {
      ...(event as Event),
      artworks: artworkIds.map((id) => byId.get(id) ?? id),
    }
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
  const bestId = await findStatementAboutEventId(artist.statementRelatedWorks)
  if (bestId === null) return null
  return getStatementAboutEvent(bestId)
}
