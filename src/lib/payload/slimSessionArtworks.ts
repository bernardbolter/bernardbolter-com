import type { Payload } from 'payload'

import type { Artwork, Session } from '@/payload-types'

const SESSION_ARTWORK_SELECT = {
  slug: true,
  title: true,
  series: true,
  seriesSlug: true,
  status: true,
} as const

function relationId(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (value && typeof value === 'object' && 'id' in value) {
    const id = (value as { id?: unknown }).id
    if (typeof id === 'number' && Number.isFinite(id)) return id
  }
  return null
}

function collectSessionArtworkIds(sessions: Array<Partial<Session>>): number[] {
  const ids = new Set<number>()
  for (const session of sessions) {
    const primary = relationId(session.primaryArtwork)
    const record = relationId(session.artworkRecord)
    if (primary != null) ids.add(primary)
    if (record != null) ids.add(record)
    for (const mentioned of session.mentionedArtworks ?? []) {
      const id = relationId(mentioned)
      if (id != null) ids.add(id)
    }
  }
  return [...ids]
}

function attachArtwork(
  value: number | Artwork | null | undefined,
  artworks: Map<number, Artwork>,
): number | Artwork | null | undefined {
  const id = relationId(value)
  if (id == null) return value
  return artworks.get(id) ?? id
}

/** Replace populated session artworks with slug/title/series cards. */
export async function attachSlimSessionArtworks<T extends Partial<Session>>(
  payload: Payload,
  sessions: T[],
): Promise<T[]> {
  const ids = collectSessionArtworkIds(sessions)
  if (!ids.length) return sessions

  const result = await payload.find({
    collection: 'artworks',
    where: { id: { in: ids } },
    limit: ids.length,
    depth: 1,
    overrideAccess: true,
    select: SESSION_ARTWORK_SELECT,
  })
  const artworks = new Map<number, Artwork>()
  for (const doc of result.docs) {
    if (typeof doc.id === 'number') artworks.set(doc.id, doc as Artwork)
  }

  return sessions.map((session) => ({
    ...session,
    primaryArtwork: attachArtwork(session.primaryArtwork, artworks),
    artworkRecord: attachArtwork(session.artworkRecord, artworks),
    mentionedArtworks: (session.mentionedArtworks ?? []).map(
      (entry) => attachArtwork(entry, artworks) as Artwork | number,
    ),
  }))
}
