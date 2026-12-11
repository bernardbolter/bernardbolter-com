import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'
import config from '@payload-config'

import { attachPublicSessionRefs } from '@/lib/artist/attachPublicSessionRefs'
import { withDbUnavailableFallback } from '@/lib/payload/buildSafeDb'
import type { Artist } from '@/payload-types'

async function fetchBioPageArtist(): Promise<Artist | null> {
  const payload = await getPayload({ config })
  const result = await payload.find({
    collection: 'artists',
    limit: 1,
    depth: 2,
    overrideAccess: false,
  })
  const raw = result.docs[0] ?? null
  return raw ? attachPublicSessionRefs(raw) : null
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
