import type { Artist } from '@/payload-types'

import { withDbRetry } from '@/lib/payload/withDbRetry'
import { shouldUseDbUnavailableFallback } from '@/lib/payload/buildSafeDb'
import { CONTACT_PAGE_SELECT, fetchPublicArtistPage } from '@/lib/payload/publicArtistPage'

/** Artist record with contact page fields for /contact. */
export async function getArtistForContactPage(): Promise<Artist | null> {
  try {
    return await withDbRetry(() =>
      fetchPublicArtistPage({
        select: CONTACT_PAGE_SELECT,
        locale: 'en',
      }),
    )
  } catch (err) {
    if (shouldUseDbUnavailableFallback(err)) {
      return null
    }
    throw err
  }
}
