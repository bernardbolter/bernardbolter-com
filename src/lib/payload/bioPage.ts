import { unstable_cache } from 'next/cache'

import { withDbUnavailableFallback } from '@/lib/payload/buildSafeDb'
import { BIO_PAGE_SELECT, fetchPublicArtistPage } from '@/lib/payload/publicArtistPage'
import type { Artist } from '@/payload-types'

async function fetchBioPageArtist(): Promise<Artist | null> {
  return fetchPublicArtistPage({
    select: BIO_PAGE_SELECT,
    attachSessions: true,
    hydrateArtworks: true,
    hydrateBioEvents: true,
  })
}

const getCachedBioPageArtist = unstable_cache(
  fetchBioPageArtist,
  ['artist-bio-page'],
  { revalidate: 3600, tags: ['artists', 'bio', 'sessions'] },
)

/** Artist row with bio media + public session refs (ISR-safe). */
export async function getBioPageArtist(): Promise<Artist | null> {
  if (process.env.NODE_ENV === 'development') {
    return withDbUnavailableFallback(fetchBioPageArtist, null)
  }
  return withDbUnavailableFallback(getCachedBioPageArtist, null)
}
