import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'
import config from '@payload-config'

import { redactSessionMessagesForPublic } from '@/lib/corpus/sessionMessagePrivacy'
import type { Session } from '@/payload-types'

async function fetchCompletedSession(sessionId: string): Promise<Session | null> {
  const payload = await getPayload({ config })
  const result = await payload.find({
    collection: 'sessions',
    where: {
      and: [
        { sessionId: { equals: sessionId } },
        { status: { equals: 'completed' } },
      ],
    },
    limit: 1,
    depth: 1,
    select: {
      sessionId: true,
      sessionType: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      completedAt: true,
      primaryArtwork: true,
      artworkRecord: true,
      mentionedArtworks: true,
      messages: true,
    },
  })
  const doc = result.docs[0] ?? null
  if (!doc) return null
  return {
    ...doc,
    messages: redactSessionMessagesForPublic(doc.messages) as Session['messages'],
  }
}

/**
 * Completed public session for /sessions/[sessionId].
 * Uncached Payload IO marks the route dynamic → private, no-store.
 */
export async function getCompletedSessionForPage(
  sessionId: string,
): Promise<Session | null> {
  const trimmed = sessionId.trim()
  if (!trimmed) return null
  if (process.env.NODE_ENV === 'development') {
    return fetchCompletedSession(trimmed)
  }
  return unstable_cache(
    () => fetchCompletedSession(trimmed),
    ['session-page', trimmed],
    { revalidate: 3600, tags: ['sessions', `session-${trimmed}`] },
  )()
}
