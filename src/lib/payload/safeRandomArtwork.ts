import type { CatalogueArtwork } from '@/types/frontend'

import { getRandomPublishedArtwork } from '@/lib/payload/siteDocuments'

const DEFAULT_TIMEOUT_MS = 1500

/**
 * 404 pages must not hang or 500 when the DB is slow/down.
 * Returns null on timeout or error so the not-found UI can still render.
 */
export async function getRandomPublishedArtworkForNotFound(
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<CatalogueArtwork | null> {
  try {
    return await Promise.race([
      getRandomPublishedArtwork(),
      new Promise<null>((resolve) => {
        setTimeout(() => resolve(null), timeoutMs)
      }),
    ])
  } catch {
    return null
  }
}
