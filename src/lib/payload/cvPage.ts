import { unstable_cache } from 'next/cache'

import { CV_PAGE_SELECT, fetchPublicArtistPage } from '@/lib/payload/publicArtistPage'
import type { Artist } from '@/payload-types'

async function fetchCvPageArtist(): Promise<Artist | null> {
  return fetchPublicArtistPage({
    select: CV_PAGE_SELECT,
    locale: 'en',
  })
}

const getCachedCvPageArtist = unstable_cache(fetchCvPageArtist, ['artist-cv-page'], {
  revalidate: 300,
  tags: ['artists'],
})

/** Artist row with CV identity fields and selected collections. */
export async function getCvPageArtist(): Promise<Artist | null> {
  if (process.env.NODE_ENV === 'development') {
    return fetchCvPageArtist()
  }
  return getCachedCvPageArtist()
}
