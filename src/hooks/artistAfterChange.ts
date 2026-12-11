import type { CollectionAfterChangeHook } from 'payload'

import { revalidateArchive } from '@/lib/cache/revalidateArchive'

/** Bust frontend cache when the artist profile or info-panel links change. */
export const artistAfterChange: CollectionAfterChangeHook = ({ context }) => {
  if (context?.skipRevalidate) return

  revalidateArchive({
    // artworks: reciprocal throughline/bio hrefs on /{slug} read artist entry slugs
    // statement/bio: throughline + bio entry page caches
    tags: ['artists', 'artworks', 'statement', 'bio'],
    paths: ['/', '/bio', '/statement', '/cv', '/contact', '/datenschutz', '/sitemap.xml'],
  })
}
